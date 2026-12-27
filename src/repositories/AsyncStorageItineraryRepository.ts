// 旅程リポジトリ（AsyncStorage 実装）
// 端末内に全旅程を 1 つの JSON 配列として保存します。
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Trip } from '@/types';
import type { ItineraryRepository } from './ItineraryRepository';

const STORAGE_KEY = 'ryotei:trips:v1';

export class AsyncStorageItineraryRepository implements ItineraryRepository {
  private queue: Promise<unknown> = Promise.resolve();

  // 連続した操作でも、読み込みと書き込みを順番に実行する。
  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.queue.then(operation, operation);
    this.queue = result.catch(() => undefined);
    return result;
  }

  private async readAll(): Promise<Trip[]> {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as Trip[]) : [];
    } catch {
      return [];
    }
  }

  private async writeAll(trips: Trip[]): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(trips));
  }

  getAll(): Promise<Trip[]> {
    return this.enqueue(() => this.readAll());
  }

  getById(id: string): Promise<Trip | null> {
    return this.enqueue(async () => {
      const all = await this.readAll();
      return all.find((t) => t.id === id) ?? null;
    });
  }

  save(trip: Trip): Promise<Trip> {
    return this.enqueue(async () => {
      const all = await this.readAll();
      const idx = all.findIndex((t) => t.id === trip.id);
      if (idx >= 0) all[idx] = trip;
      else all.push(trip);
      await this.writeAll(all);
      return trip;
    });
  }

  update(id: string, patch: Partial<Trip>): Promise<Trip> {
    return this.enqueue(async () => {
      const all = await this.readAll();
      const idx = all.findIndex((t) => t.id === id);
      if (idx < 0) throw new Error(`Trip not found: ${id}`);
      const updated: Trip = {
        ...all[idx],
        ...patch,
        id,
        updatedAt: new Date().toISOString(),
      };
      all[idx] = updated;
      await this.writeAll(all);
      return updated;
    });
  }

  delete(id: string): Promise<void> {
    return this.enqueue(async () => {
      const all = await this.readAll();
      await this.writeAll(all.filter((t) => t.id !== id));
    });
  }
}
