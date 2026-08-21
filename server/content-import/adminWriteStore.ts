import { Timestamp, type Firestore, type Transaction } from 'firebase-admin/firestore';
import type {
  ContentWriteStore,
  ContentWriteTransaction,
  StoredDocument,
} from './types';

function transactionAdapter(
  firestore: Firestore,
  transaction: Transaction
): ContentWriteTransaction {
  return {
    async get(path: string): Promise<StoredDocument> {
      const snapshot = await transaction.get(firestore.doc(path));
      return {
        id: snapshot.id,
        exists: snapshot.exists,
        data: snapshot.exists ? snapshot.data() ?? null : null,
      };
    },
    create(path, data) {
      transaction.create(firestore.doc(path), data);
    },
    set(path, data) {
      transaction.set(firestore.doc(path), data);
    },
    update(path, data) {
      transaction.update(firestore.doc(path), data as never);
    },
  };
}

export function createAdminWriteStore(firestore: Firestore): ContentWriteStore {
  return {
    async getDocument(path: string): Promise<StoredDocument> {
      const snapshot = await firestore.doc(path).get();
      return {
        id: snapshot.id,
        exists: snapshot.exists,
        data: snapshot.exists ? snapshot.data() ?? null : null,
      };
    },
    runTransaction(callback) {
      return firestore.runTransaction((transaction) =>
        callback(transactionAdapter(firestore, transaction))
      );
    },
    async createDocument(path, data) {
      await firestore.doc(path).create(data);
    },
    async setDocument(path, data) {
      await firestore.doc(path).set(data);
    },
    async updateDocument(path, data) {
      await firestore.doc(path).update(data as never);
    },
    now: () => Timestamp.now(),
  };
}
