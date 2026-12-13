import { Mutex } from "async-mutex";

export class ObjectWithLock<T, K> {
  protected obj: T;
  protected lock: Mutex;
  protected getter: ({ obj, meta }: { obj: T, meta: K }) => Promise<any>
  protected setter: ({ obj, meta }: { obj: T, meta: K }) => Promise<any>

  constructor(
    { obj, getter, setter }: {
      obj: T,
      getter: ({ obj, meta }: { obj: T, meta: K }) => Promise<any>,
      setter: ({ obj, meta }: { obj: T, meta: K }) => Promise<any>,
    }) {
    this.lock = new Mutex();

    this.obj = obj;
    this.getter = getter;
    this.setter = setter;
  }

  async get(meta: any): Promise<any> {
    const release = await this.lock.acquire();
    try {
      let result = await this.getter({ obj: this.obj, meta: meta });
      if (!result) {
        return await this.setter({ obj: this.obj, meta: meta });
      }
    } finally {
      release();
    }
  }

  async set(meta: any): Promise<any> {
    const release = await this.lock.acquire();
    try {
      return await this.setter({ obj: this.obj, meta: meta });
    } finally {
      release();
    }
  }
}