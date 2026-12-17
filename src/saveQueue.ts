export class SaveQueue {
  private pending = new Map<string, { timer: ReturnType<typeof setTimeout>; run: () => void }>();
  private writes = Promise.resolve();

  schedule(id: string, write: () => Promise<void>) {
    clearTimeout(this.pending.get(id)?.timer);
    const run = () => {
      this.pending.delete(id);
      this.writes = this.writes.then(write);
    };
    this.pending.set(id, { timer: setTimeout(run, 1000), run });
  }

  async flush() {
    let last;
    do {
      for (const { timer, run } of this.pending.values()) {
        clearTimeout(timer);
        run();
      }
      last = this.writes;
      await last;
    } while (this.pending.size || last !== this.writes);
  }
}
