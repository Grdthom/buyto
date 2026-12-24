/** Code secret des rubriques. C'est un verrou d'écran : il arrête un regard, il ne chiffre pas les données. */
import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from 'expo-crypto';

export type Lock = { list_id: string; salt: string; hash: string };
const digest = (salt: string, code: string) => digestStringAsync(CryptoDigestAlgorithm.SHA256, `${salt}:${code}`);

export async function makeLock(list_id: string, code: string): Promise<Lock> {
  const salt = randomUUID();
  return { list_id, salt, hash: await digest(salt, code) };
}
export const matches = async (lock: Lock, code: string) => (await digest(lock.salt, code)) === lock.hash;

/** Rubriques ouvertes avec leur code, le temps d'y rester. */
export const unlocked = new Set<string>();
