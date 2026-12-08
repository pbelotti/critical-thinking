/**
 * Splits streamed text into speakable sentences, so text-to-speech can start
 * on the first sentence while the rest is still being written.
 */
export class SentenceSplitter {
  private buffer = "";
  constructor(private minLength = 12) {}

  push(delta: string): string[] {
    this.buffer += delta;
    const out: string[] = [];
    const re = /[.!?…]+["'”’)\]]*\s+/g;
    let start = 0;
    let match: RegExpExecArray | null;
    while ((match = re.exec(this.buffer)) !== null) {
      const end = match.index + match[0].length;
      const sentence = this.buffer.slice(start, end).trim();
      if (sentence.length >= this.minLength) {
        out.push(sentence);
        start = end;
      }
    }
    this.buffer = this.buffer.slice(start);
    return out;
  }

  flush(): string {
    const rest = this.buffer.trim();
    this.buffer = "";
    return rest;
  }
}
