import { z } from 'zod';

export const initial = [
  ['Notebook', 'NB', 'laptop'],
  ['Computador de escritorio', 'PC', 'pc'],
  ['Monitor', 'MON', 'monitor'],
  ['Impresora', 'IMP', 'printer'],
  ['Tablet', 'TAB', 'tablet'],
  ['Teléfono celular', 'CEL', 'phone'],
  ['Router', 'RTR', 'router'],
  ['Switch', 'SW', 'switch'],
  ['Cámara de seguridad', 'CAM', 'camera'],
  ['Otros', 'OTR', 'box'],
  ['Proyector', 'PRO', 'projector'],
  ['Televisor', 'TV', 'tv'],
  ['Smartphone', 'SP', 'smartphone'],
] as const;
export const formats = ['P-Y-N', 'Y-P-N', 'P_N_Y', 'P.Y.N'] as const;
export const states = ['Registrado', 'En uso', 'En reparación', 'De baja'] as const;
export const tables = ['categories', 'destination_devices', 'registrations'] as const;
export type Table = (typeof tables)[number];
const flag = z.union([z.literal(0), z.literal(1)]);
const label = z.string().trim().min(1).max(90);
const short = z.string().trim().max(100);
const date = z.iso.datetime({ offset: true });
const base = z.object({
  id: z.uuid(),
  created_at: date,
  updated_at: date,
  edit_id: z.uuid(),
  rev: z.number().int().nonnegative(),
  sync_status: z.enum(['pending', 'synced', 'conflict', 'seed']),
});
export const schemas = {
  categories: base.extend({
    name: label,
    prefix: z.string().regex(/^[A-Z0-9]{1,10}$/),
    icon: z.enum(initial.map((e) => e[2])),
    active: flag,
  }),
  destination_devices: base.extend({ name: label, description: z.string().trim().max(500), active: flag }),
  registrations: base.extend({
    category_id: z.uuid(),
    destination_device_id: z.uuid().nullable(),
    brand: short,
    model: short,
    manufacturer_serial: short.min(1).nullable().default(null),
    barcode: z
      .string()
      .max(4096)
      .refine((v) => !!v.trim() && !v.includes('\0')),
    barcode_format: z.string().min(1).max(60),
    generated_serial: z.string().regex(/^[A-Z0-9_.-]{1,100}$/),
    image_url: z
      .string()
      .max(1500000)
      .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/)
      .nullable(),
    observations: z.string().trim().max(2000),
    status: z.enum(states),
    deleted_at: date.nullable(),
  }),
};
export const prefs = z.object({
  serial_format: z
    .string()
    .regex(/^[PYN][._-][PYN][._-][PYN]$/)
    .refine((v) => ['P', 'Y', 'N'].every((k) => v.includes(k))),
  company: z
    .string()
    .regex(/^[A-Z0-9]{0,10}$/)
    .default(''),
  serial_year: z.number().int().min(2000).max(9999).nullable().default(null),
  first_number: z.number().int().min(1).max(999999999999).default(1),
  continuous: flag.default(0),
  serial_length: z.number().int().min(4).max(12),
  sound_enabled: flag,
  vibration_enabled: flag,
  automatic_save: flag,
  save_photographs: flag,
  dark_mode: flag,
  auto_sync: flag,
});
export type Settings = z.infer<typeof prefs>;
export type Category = z.infer<typeof schemas.categories>;
export type Destination = z.infer<typeof schemas.destination_devices>;
export type Registration = z.infer<typeof schemas.registrations>;
export type Row = Category | Destination | Registration;
export type Draft = Pick<
  Registration,
  | 'category_id'
  | 'destination_device_id'
  | 'brand'
  | 'model'
  | 'manufacturer_serial'
  | 'observations'
  | 'status'
>;
export type Reading = Pick<Registration, 'barcode' | 'barcode_format' | 'image_url'>;
export type Filter = {
  query?: string;
  day?: string;
  from?: string;
  to?: string;
  order?: 'newest' | 'oldest' | 'device' | 'serial';
  category?: string;
  status?: string;
  recent?: boolean;
  pending?: boolean;
  trash?: boolean;
};
export const emptyDraft: Draft = {
  category_id: '',
  destination_device_id: null,
  brand: '',
  model: '',
  manufacturer_serial: null,
  observations: '',
  status: 'Registrado',
};
export function localDay(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}
export class InputError extends Error {}
// Android scanFromURLAsync serializes ML Kit's integer flags. Live camera events use names.
const mlKit: Record<number, string> = {
  1: 'code128',
  2: 'code39',
  16: 'datamatrix',
  32: 'ean13',
  64: 'ean8',
  128: 'itf',
  256: 'qr',
  512: 'upc_a',
  1024: 'upc_e',
  2048: 'pdf417',
};
export function decodeEvent(event: { data: string; raw?: string; type: string | number }) {
  let barcode_format = mlKit[Number(event.type)] ?? String(event.type ?? '').trim();
  const barcode = event.raw || event.data;
  if (barcode_format === 'itf14' || barcode_format === 'interleaved2of5') barcode_format = 'itf';
  if (barcode_format === 'ean13' && barcode?.length === 12) barcode_format = 'upc_a';
  if (!barcode_format || !barcode?.trim() || barcode.includes('\0') || barcode.length > 4096) {
    throw new InputError('El código está vacío o no es válido. Admite hasta 4096 caracteres.');
  }
  return { barcode_format, barcode };
}
export function friendly(error: unknown) {
  if (error instanceof InputError) return error.message;
  if (error instanceof z.ZodError)
    return 'Revisa los campos. Hay un dato vacío, no válido o demasiado largo.';
  if (/SQLITE_FULL|disk is full|database or disk is full/i.test(String(error)))
    return 'No hay espacio suficiente. Libera espacio y vuelve a intentarlo.';
  if (String(error).includes('UNIQUE'))
    return 'Ya existe un registro con ese identificador. Revisa los datos e inténtalo de nuevo.';
  return 'No se pudo completar la operación. Revisa el espacio disponible y vuelve a intentarlo.';
}
