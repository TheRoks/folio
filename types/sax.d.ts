declare module 'sax' {
  export interface Tag {
    name: string;
    attributes: Record<string, string>;
  }
  export interface Parser {
    onopentag: ((tag: Tag) => void) | null;
    onclosetag: ((name: string) => void) | null;
    ondoctype: ((value: string) => void) | null;
    onerror: ((error: Error) => void) | null;
    write(input: string): Parser;
    close(): Parser;
  }
  const sax: { parser(strict: boolean, options?: object): Parser };
  export default sax;
}
