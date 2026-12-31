import { InputError } from './model';
export interface Native {
  run(raw: string): string;
  process(raw: string): Promise<string>;
}
export type SQL = { sql: string; args: (string | number | null)[] };
function result<T>(text: string): T {
  const response = JSON.parse(text);
  if (response.error) throw new InputError(response.error);
  if (!Object.prototype.hasOwnProperty.call(response, 'value'))
    throw new InputError('Respuesta del motor no válida.');
  return response.value as T;
}
export class Engine {
  constructor(private native: Native) {}
  run<T>(input: object): T {
    return result<T>(this.native.run(JSON.stringify(input)));
  }
  async process<T>(input: object): Promise<T> {
    return result<T>(await this.native.process(JSON.stringify(input)));
  }
}
