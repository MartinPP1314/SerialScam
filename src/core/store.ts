import { z } from 'zod';
import type { Engine, SQL } from './engine';
import { migrate } from './schema';
import {
  initial,
  prefs,
  schemas,
  localDay,
  tables,
  InputError,
  type Category,
  type Destination,
  type Draft,
  type Filter,
  type Reading,
  type Registration,
  type Row,
  type Settings,
  type Table,
} from './model';

type Value = string | number | null;
export interface DB {
  getAllAsync?<T>(sql: string, ...args: Value[]): Promise<T[]>;
  execSync(sql: string): void;
  runSync(sql: string, ...args: Value[]): { changes: number };
  getFirstSync<T>(sql: string, ...args: Value[]): T | null;
  getAllSync<T>(sql: string, ...args: Value[]): T[];
  withTransactionSync(fn: () => void): void;
}
export type Summary = Omit<Registration, 'image_url'> & {
  category: string;
  icon: Category['icon'];
  destination: string | null;
};
export type Outcome = { kind: 'duplicate' | 'created'; unique?: boolean; record: Registration };
export const defaultId = (i: number) => '00000000-0000-4000-8000-' + String(i + 1).padStart(12, '0');

export class Store {
  constructor(
    readonly db: DB,
    private uuid: () => string,
    readonly core: Engine,
    private clock = () => new Date(),
  ) {
    migrate(db, core);
    db.execSync('PRAGMA secure_delete=ON;');
    db.withTransactionSync(() => {
      if (!this.meta('privacyDefaults')) {
        this.changeSettings({ auto_sync: 0, save_photographs: 0 });
        this.setMeta('privacyDefaults', '1');
      }
      initial.forEach(([name, prefix, icon], i) => {
        const id = defaultId(i),
          now = this.now();
        db.runSync(
          "INSERT OR IGNORE INTO categories(id,name,prefix,icon,active,created_at,updated_at,edit_id,sync_status) VALUES(?,?,?,?,1,?,?,?,'seed')",
          id,
          name,
          prefix,
          icon,
          now,
          now,
          id,
        );
      });
    });
  }
  now() {
    return this.clock().toISOString();
  }
  meta(key: string) {
    return this.db.getFirstSync<{ value: string }>('SELECT value FROM metadata WHERE key=?', key)?.value;
  }
  setMeta(key: string, value: string) {
    this.db.runSync('INSERT OR REPLACE INTO metadata VALUES(?,?)', key, value);
  }
  settings() {
    return prefs.parse(this.db.getFirstSync('SELECT * FROM settings'));
  }
  changeSettings(partial: Partial<Settings>) {
    const row = prefs.parse({ ...this.settings(), ...partial });
    this.db.runSync(
      'UPDATE settings SET ' +
        Object.keys(row)
          .map((k) => k + '=?')
          .join(','),
      ...Object.values(row),
    );
  }
  categories() {
    return this.db.getAllSync<Category>('SELECT * FROM categories ORDER BY active DESC,rowid');
  }
  destinations() {
    return this.db.getAllSync<Destination>(
      'SELECT * FROM destination_devices ORDER BY active DESC,name COLLATE NOCASE',
    );
  }
  get<T extends Row>(kind: Table, id: string) {
    return this.db.getFirstSync<T>(`SELECT * FROM ${kind} WHERE id=?`, id);
  }
  registration(id: string) {
    return this.get<Registration>('registrations', id);
  }
  write(kind: Table, raw: unknown) {
    // Both column names and values go through a closed schema, including downloaded rows.
    const row = schemas[kind].parse(raw);
    const cols = Object.keys(row);
    this.db.runSync(
      `INSERT INTO ${kind} (${cols}) VALUES (${cols.map(() => '?')})
    ON CONFLICT(id) DO UPDATE SET ${cols.map((k) => k + '=excluded.' + k)}`,
      ...Object.values(row),
    );
  }
  private stamp(old?: Row | null) {
    if (old?.sync_status === 'conflict')
      throw new InputError('Resuelve el conflicto desde Ajustes antes de editar.');
    const now = this.now();
    return {
      id: old?.id ?? this.uuid(),
      created_at: old?.created_at ?? now,
      updated_at: now,
      rev: old?.rev ?? 0,
      edit_id: this.uuid(),
      sync_status: 'pending' as const,
    };
  }
  saveCategory(data: Pick<Category, 'name' | 'prefix' | 'icon' | 'active'>, id?: string) {
    const row = schemas.categories.parse({ ...data, ...this.stamp(id ? this.get('categories', id) : null) });
    if (
      this.categories().some(
        (c) =>
          c.id !== row.id && (c.name.toLowerCase() === row.name.toLowerCase() || c.prefix === row.prefix),
      )
    )
      throw new InputError('Ese nombre o prefijo ya está en uso.');
    this.write('categories', row);
  }
  saveDestination(data: Pick<Destination, 'name' | 'description' | 'active'>, id?: string) {
    const row = schemas.destination_devices.parse({
      ...data,
      ...this.stamp(id ? this.get('destination_devices', id) : null),
    });
    if (this.destinations().some((d) => d.id !== row.id && d.name.toLowerCase() === row.name.toLowerCase()))
      throw new InputError('Ya existe un equipo con ese nombre.');
    this.write('destination_devices', row);
  }
  private checkDestination(id: string | null, prev?: string | null) {
    if (id && id !== prev && !this.get<Destination>('destination_devices', id)?.active)
      throw new InputError('Selecciona un equipo de destino activo.');
  }
  duplicate(code: string) {
    return this.db.getFirstSync<Registration>(
      'SELECT * FROM registrations WHERE barcode=? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1',
      code,
    );
  }
  remaining(year = this.clock().getFullYear()) {
    return (
      this.db.getFirstSync<{ n: number }>(
        'SELECT range_end-last_number n FROM serial_sequences WHERE id=?',
        'cloud-' + year,
      )?.n ?? 0
    );
  }
  lease(year: number, start: number, end: number) {
    if (
      ![year, start, end].every(Number.isSafeInteger) ||
      start < 1 ||
      start > end ||
      this.remaining(year) > 0
    )
      throw new InputError('Rango de numeración no válido.');
    this.db.runSync(
      'INSERT OR REPLACE INTO serial_sequences(id,year,last_number,range_end) VALUES(?,?,?,?)',
      'cloud-' + year,
      year,
      start - 1,
      end,
    );
  }
  private inspect(draft: Draft, reading: Reading) {
    const { image_url, ...code } = reading;
    const row = { ...draft, ...code, manufacturer_serial: draft.manufacturer_serial?.trim() || null };
    const { identity, shared } = this.core.run<{ identity: SQL; shared: SQL }>({ op: 'lookup', row });
    const match = (q: SQL) => this.db.getFirstSync<Registration & { unique_match: number }>(q.sql, ...q.args);
    return { row, image_url, old: match(identity) ?? match(shared) };
  }
  preview(settings: Settings, prefix: string) {
    return this.core.run<string>({ op: 'preview', settings, prefix, year: this.clock().getFullYear() });
  }
  register(draft: Draft, reading: Reading, allowAnother = false): Outcome {
    let out!: Outcome;
    this.db.withTransactionSync(() => {
      const { old, row, image_url } = this.inspect(draft, reading);
      const cat = this.get<Category>('categories', draft.category_id);
      if (!cat?.active) throw new InputError('Vuelve a seleccionar una categoría activa.');
      const now = this.now();
      if (old && (old.unique_match || !allowAnother)) {
        this.db.runSync('INSERT INTO duplicate_attempts VALUES(?,?)', now, cat.id);
        out = { kind: 'duplicate', record: old, unique: !!old.unique_match };
        return;
      }
      this.checkDestination(draft.destination_device_id);
      const settings = this.settings();
      const year = settings.serial_year ?? new Date(now).getFullYear();
      const reserved = this.remaining(year) > 0;
      const key = (reserved ? 'cloud-' : 'local-') + year;
      const last =
        this.db.getFirstSync<{ n: number }>('SELECT last_number n FROM serial_sequences WHERE id=?', key)
          ?.n ?? 0;
      const { sequence, insert, id } = this.core.run<{
        id: string;
        sequence: SQL;
        insert: SQL & { tail: (string | null)[] };
      }>({
        op: 'sequence',
        row,
        now,
        settings,
        year,
        prefix: cat.prefix,
        reserved,
        last,
      });
      if (this.db.runSync(sequence.sql, ...sequence.args).changes !== 1)
        throw new InputError('Cambió la numeración. Reintenta el registro.');
      if (this.db.runSync(insert.sql, ...insert.args, image_url, ...insert.tail).changes !== 1)
        throw new InputError('Vuelve a seleccionar un dispositivo activo.');
      const record = schemas.registrations.parse(this.registration(id));
      this.setMeta('lastCategory', cat.id);
      out = { kind: 'created', record };
    });
    return out;
  }
  edit(
    id: string,
    patch: Partial<Omit<Draft, 'category_id'>> & { deleted_at?: string | null },
    expected?: string,
  ) {
    const r = this.registration(id);
    if (!r || (expected && r.edit_id !== expected))
      throw new InputError('El registro cambió. Ábrelo de nuevo antes de editar.');
    this.checkDestination(patch.destination_device_id ?? null, r.destination_device_id);
    const changes = z
      .object({
        brand: z.string(),
        model: z.string(),
        manufacturer_serial: z
          .string()
          .trim()
          .nullable()
          .transform((s) => s || null),
        observations: z.string(),
        status: z.string(),
        destination_device_id: z.string().nullable(),
        deleted_at: z.string().nullable(),
      })
      .partial()
      .strict()
      .parse(patch);
    const updated = { ...r, ...changes, ...this.stamp(r) };
    const { image_url, ...fields } = updated;
    this.core.run({ op: 'fields', row: fields });
    this.write('registrations', updated);
  }
  counts() {
    const start = this.clock();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 1);
    return this.db.getFirstSync<{ total: number; today: number }>(
      'SELECT count(*) total,count(CASE WHEN created_at>=? AND created_at<? THEN 1 END) today FROM registrations WHERE deleted_at IS NULL',
      start.toISOString(),
      end.toISOString(),
    )!;
  }
  private plan(filter: Filter, limit?: number, offset = 0) {
    return this.core.run<SQL & { count: SQL }>({
      op: 'list',
      filter,
      limit,
      offset,
      since: new Date(+this.clock() - 7 * 86400000).toISOString(),
    });
  }
  list(f: Filter = {}, limit?: number) {
    const plan = this.plan(f, limit);
    return this.db.getAllSync<Summary>(plan.sql, ...plan.args);
  }
  private async all<T>(q: SQL): Promise<T[]> {
    return this.db.getAllAsync
      ? this.db.getAllAsync<T>(q.sql, ...q.args)
      : this.db.getAllSync<T>(q.sql, ...q.args);
  }
  async page(f: Filter, limit?: number, offset = 0) {
    const plan = this.plan(f, limit, offset);
    const rows = await this.all<Summary>(plan);
    const total =
      limit && rows.length === limit
        ? (await this.all<{ n: number }>(plan.count))[0].n
        : offset + rows.length;
    return { rows, total };
  }
  async statistics(filter: Filter) {
    const { totals, groups, duplicates, args } = this.core.run<{
      totals: string;
      groups: string;
      duplicates: string;
      args: string[];
    }>({ op: 'stats', filter });
    const day = this.clock(),
      today = localDay(day);
    day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
    const [metrics, counts, dup, last] = await Promise.all([
      this.all<{ total: number; today: number; week: number; month: number; pending: number }>({
        sql: totals,
        args: [today, localDay(day), today, today.slice(0, 7), ...args],
      }),
      this.all<{ category_id: string; n: number }>({ sql: groups, args }),
      this.all<{ n: number }>({ sql: duplicates, args }),
      this.all<Summary>(this.plan(filter, 5)),
    ]);
    return { ...metrics[0], groups: counts, duplicates: dup[0].n, last };
  }
  pending() {
    return tables.reduce(
      (n, k) =>
        n +
        this.db.getFirstSync<{ n: number }>(
          `SELECT count(*) n FROM ${k} WHERE sync_status IN ('pending','conflict')`,
        )!.n,
      0,
    );
  }
  purgeLocal(id: string, editId: string) {
    this.db.withTransactionSync(() => {
      if (this.meta('owner'))
        throw new InputError('Solicita la supresión coordinada al responsable del inventario vinculado.');
      const result = this.db.runSync(
        `DELETE FROM registrations WHERE id=? AND edit_id=? AND deleted_at IS NOT NULL AND rev=0 AND sync_status='pending' AND NOT EXISTS (SELECT 1 FROM conflicts WHERE kind='registrations' AND id=?)`,
        id,
        editId,
        id,
      );
      if (!result.changes) throw new InputError('El registro cambió o no se puede eliminar localmente.');
    });
  }
  backupData(registrations: Registration[]) {
    return {
      version: 2,
      owner: this.meta('owner') ?? null,
      settings: this.settings(),
      categories: this.categories(),
      destination_devices: this.destinations(),
      registrations,
    };
  }
  backup() {
    const file = this.backupData(this.db.getAllSync<Registration>('SELECT * FROM registrations'));
    this.core.run({ op: 'backup', file, owner: file.owner });
    return JSON.stringify(file);
  }
  async portable(selection?: Summary[]) {
    const ids = selection?.map((r) => r.id);
    const q: SQL = ids
      ? {
          sql: 'SELECT * FROM registrations WHERE id IN (SELECT value FROM json_each(?))',
          args: [JSON.stringify(ids)],
        }
      : { sql: 'SELECT * FROM registrations', args: [] };
    const [{ n }] = await this.all<{ n: number }>({
      sql:
        'SELECT coalesce(sum(length(image_url)+length(observations)+length(barcode)+750),0) n FROM (' +
        q.sql +
        ')',
      args: q.args,
    });
    if (n > 24000000) throw new InputError('La copia supera 24 MB. Exporta por intervalos de fechas.');
    const file = this.backupData(await this.all<Registration>(q));
    await this.core.process({ op: 'backup', file, owner: file.owner });
    return JSON.stringify(file);
  }
  restore(json: string) {
    const raw = JSON.parse(json);
    this.core.run({ op: 'backup', file: raw, owner: this.meta('owner') ?? null });
    const file = z
      .object({
        version: z.union([z.literal(1), z.literal(2)]),
        owner: z.uuid().nullable(),
        settings: prefs,
        categories: z.array(schemas.categories),
        destination_devices: z.array(schemas.destination_devices),
        registrations: z.array(schemas.registrations),
      })
      .parse(raw);
    if (file.owner && file.owner !== this.meta('owner'))
      throw new InputError('Inicia sesión con la cuenta de la copia antes de restaurar.');
    let added = 0;
    this.db.withTransactionSync(() => {
      for (const kind of tables)
        for (const row of file[kind]) {
          const existing = this.get(kind, row.id);
          if (existing && existing.sync_status !== 'seed') continue;
          this.write(kind, { ...row, sync_status: row.sync_status === 'seed' ? 'seed' : 'pending', rev: 0 });
          added++;
        }
      const { auto_sync, save_photographs } = this.settings();
      this.changeSettings({ ...file.settings, auto_sync, save_photographs });
    });
    return added;
  }
}
