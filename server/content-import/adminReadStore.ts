import type { Firestore } from 'firebase-admin/firestore';
import type { ContentReadStore, StoredDocument } from './types';

export function createAdminReadStore(firestore: Firestore): ContentReadStore {
  return {
    async getDocument(path: string): Promise<StoredDocument> {
      const snapshot = await firestore.doc(path).get();
      return {
        id: snapshot.id,
        exists: snapshot.exists,
        data: snapshot.exists ? snapshot.data() ?? null : null,
      };
    },
  };
}

