// 云端实时存储（Firebase Firestore 动态导入实现）
// 说明：为避免在未安装依赖时构建失败，采用按需动态 import。若未安装 firebase 依赖，将自动降级到本地存储。

import type { Organization, Person, Leave } from '../types';

let _app: any = null;
let _db: any = null;
let _auth: any = null;

function getFirebaseConfig() {
  // 使用 Expo 公共环境变量（同时兼容 RN 与 Web）
  return {
    apiKey: (process as any).env?.EXPO_PUBLIC_FIREBASE_API_KEY || '',
    authDomain: (process as any).env?.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
    projectId: (process as any).env?.EXPO_PUBLIC_FIREBASE_PROJECT_ID || '',
    storageBucket: (process as any).env?.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: (process as any).env?.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: (process as any).env?.EXPO_PUBLIC_FIREBASE_APP_ID || '',
  };
}

export async function initCloud() {
  if (_app && _db && _auth) return { app: _app, db: _db, auth: _auth };
  try {
    const { initializeApp, getApps, getApp } = await import('firebase/app');
    const { getFirestore } = await import('firebase/firestore');
    const { getAuth, signInAnonymously } = await import('firebase/auth');

    const config = getFirebaseConfig();
    if (!config.projectId) {
      throw new Error('缺少 Firebase 配置，请在 .env 中设置 EXPO_PUBLIC_FIREBASE_* 变量');
    }

    _app = getApps().length ? getApp() : initializeApp(config);
    _db = getFirestore(_app);
    _auth = getAuth(_app);

    // 匿名登录（需在 Firebase 控制台开启匿名登录，并配置安全规则）
    try {
      if (!_auth.currentUser) {
        await signInAnonymously(_auth);
      }
    } catch (e) {
      console.warn('匿名登录失败，可读操作可能受限：', e);
    }

    return { app: _app, db: _db, auth: _auth };
  } catch (e) {
    console.warn('未安装 firebase 依赖或初始化失败，降级为本地存储。错误：', e);
    throw e;
  }
}

function reviveDatesFromFirestore(obj: any): any {
  if (obj == null) return obj;
  if (typeof obj !== 'object') return obj;

  // Firestore Timestamp 对象识别：含有 toDate 方法
  if (typeof (obj as any).toDate === 'function') {
    return (obj as any).toDate();
  }

  if (Array.isArray(obj)) {
    return obj.map(reviveDatesFromFirestore);
  }
  const out: any = {};
  for (const k of Object.keys(obj)) {
    out[k] = reviveDatesFromFirestore(obj[k]);
  }
  return out;
}

function serializeForFirestore(obj: any): any {
  if (obj == null) return obj;
  if (obj instanceof Date) return obj; // Firestore 可直接存 Date
  if (typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(serializeForFirestore);
  const out: any = {};
  for (const k of Object.keys(obj)) {
    const v = (obj as any)[k];
    out[k] = serializeForFirestore(v);
  }
  return out;
}

export async function getOrganizationCloud(orgId: string): Promise<Organization | null> {
  const { db } = await initCloud();
  const { doc, getDoc } = await import('firebase/firestore');
  const ref = doc(db, 'organizations', orgId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  const data = reviveDatesFromFirestore(snap.data());
  return data as Organization;
}

export async function saveOrganizationCloud(org: Organization): Promise<void> {
  const { db } = await initCloud();
  const { doc, setDoc } = await import('firebase/firestore');
  const ref = doc(db, 'organizations', org.id);
  const payload = serializeForFirestore(org);
  await setDoc(ref, payload, { merge: true });
}

export async function deleteOrganizationCloud(orgId: string): Promise<void> {
  const { db } = await initCloud();
  const { doc, deleteDoc } = await import('firebase/firestore');
  await deleteDoc(doc(db, 'organizations', orgId));
}

export async function subscribeOrganizationCloud(orgId: string, cb: (org: Organization | null) => void): Promise<() => void> {
  const { db } = await initCloud();
  const { doc, onSnapshot } = await import('firebase/firestore');
  const ref = doc(db, 'organizations', orgId);
  const unsubscribe = onSnapshot(ref, (snap: any) => {
    if (!snap.exists()) {
      cb(null);
    } else {
      cb(reviveDatesFromFirestore(snap.data()) as Organization);
    }
  }, (err: any) => {
    console.error('订阅组织失败：', err);
  });
  return unsubscribe;
}

export async function listOrganizationsCloud(): Promise<Organization[]> {
  const { db } = await initCloud();
  const { collection, getDocs } = await import('firebase/firestore');
  const col = collection(db, 'organizations');
  const snap = await getDocs(col);
  const out: Organization[] = [];
  snap.forEach((docSnap: any) => {
    const data = reviveDatesFromFirestore(docSnap.data());
    out.push(data as Organization);
  });
  return out;
}

