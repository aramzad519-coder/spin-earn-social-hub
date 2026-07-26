import {
  doc,
  updateDoc,
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  deleteDoc,
  increment,
  setDoc,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import {
  WithdrawRequest,
  DepositRequest,
  UserProfile,
  AppSettings,
  SocialTask,
  Announcement,
  NotificationItem,
  TransactionItem,
} from '../types';

/**
 * Approve Withdrawal
 */
export async function approveWithdrawal(request: WithdrawRequest) {
  const reqRef = doc(db, 'withdraw', request.id);
  await updateDoc(reqRef, {
    status: 'approved',
    processedAt: new Date().toISOString(),
  });

  // Send Notification to user
  await addDoc(collection(db, 'notifications'), {
    uid: request.uid,
    title: '✅ Withdraw Approved!',
    message: `Your withdrawal of ${request.amountTaka} BDT via ${request.paymentMethod} (${request.mobileNumber}) has been sent!`,
    isRead: false,
    type: 'withdraw',
    createdAt: new Date().toISOString(),
  } as Omit<NotificationItem, 'id'>);
}

/**
 * Reject Withdrawal and refund points
 */
export async function rejectWithdrawal(request: WithdrawRequest, adminNote: string, pointRate: number = 200) {
  const reqRef = doc(db, 'withdraw', request.id);
  await updateDoc(reqRef, {
    status: 'rejected',
    adminNote,
    processedAt: new Date().toISOString(),
  });

  // Refund user points and balance
  const userRef = doc(db, 'users', request.uid);
  const takaAmount = request.amountTaka || (request.pointsDeducted / pointRate);
  
  await updateDoc(userRef, {
    points: increment(request.pointsDeducted),
    walletBalance: increment(takaAmount),
  });

  // Notification
  await addDoc(collection(db, 'notifications'), {
    uid: request.uid,
    title: '❌ Withdraw Rejected',
    message: `Withdrawal of ${request.amountTaka} BDT rejected. Reason: ${adminNote}. Points refunded (+${request.pointsDeducted}).`,
    isRead: false,
    type: 'withdraw',
    createdAt: new Date().toISOString(),
  } as Omit<NotificationItem, 'id'>);
}

/**
 * Approve Deposit and credit user balance & points
 */
export async function approveDeposit(request: DepositRequest, pointRate: number = 200) {
  const depRef = doc(db, 'deposit', request.id);
  await updateDoc(depRef, {
    status: 'approved',
    processedAt: new Date().toISOString(),
  });

  // Calculate equivalent points
  const addedPoints = Math.round(request.amountTaka * pointRate);
  const userRef = doc(db, 'users', request.uid);

  await updateDoc(userRef, {
    walletBalance: increment(request.amountTaka),
    points: increment(addedPoints),
  });

  // Ledger transaction
  await addDoc(collection(db, 'transactions'), {
    uid: request.uid,
    type: 'deposit',
    amount: request.amountTaka,
    currency: 'BDT',
    title: 'Deposit Approved',
    description: `Deposit of ${request.amountTaka} BDT credited (+${addedPoints} Points)`,
    status: 'completed',
    createdAt: new Date().toISOString(),
  } as Omit<TransactionItem, 'id'>);

  // Notification
  await addDoc(collection(db, 'notifications'), {
    uid: request.uid,
    title: '💰 Deposit Approved!',
    message: `Your deposit of ${request.amountTaka} BDT is verified. +${addedPoints} Points credited to your account!`,
    isRead: false,
    type: 'deposit',
    createdAt: new Date().toISOString(),
  } as Omit<NotificationItem, 'id'>);
}

/**
 * Reject Deposit
 */
export async function rejectDeposit(request: DepositRequest, adminNote: string) {
  const depRef = doc(db, 'deposit', request.id);
  await updateDoc(depRef, {
    status: 'rejected',
    adminNote,
    processedAt: new Date().toISOString(),
  });

  // Notification
  await addDoc(collection(db, 'notifications'), {
    uid: request.uid,
    title: '❌ Deposit Rejected',
    message: `Your deposit of ${request.amountTaka} BDT was rejected. Note: ${adminNote}`,
    isRead: false,
    type: 'deposit',
    createdAt: new Date().toISOString(),
  } as Omit<NotificationItem, 'id'>);
}

/**
 * Block / Unblock user
 */
export async function toggleBlockUser(userId: string, isBlocked: boolean) {
  const userRef = doc(db, 'users', userId);
  await updateDoc(userRef, { isBlocked: !isBlocked });
}

/**
 * Edit User points / wallet balance directly
 */
export async function editUserWallet(userId: string, newPoints: number, newBalance: number) {
  const userRef = doc(db, 'users', userId);
  await updateDoc(userRef, {
    points: newPoints,
    walletBalance: newBalance,
  });
}

/**
 * Save Global App Settings
 */
export async function updateSettings(newSettings: Partial<AppSettings>) {
  const settingsRef = doc(db, 'settings', 'app_settings');
  await updateDoc(settingsRef, {
    ...newSettings,
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Create Announcement
 */
export async function createAnnouncement(title: string, content: string, type: 'info' | 'success' | 'warning' = 'info') {
  await addDoc(collection(db, 'announcements'), {
    title,
    content,
    type,
    active: true,
    createdAt: new Date().toISOString(),
  } as Omit<Announcement, 'id'>);
}

/**
 * Delete Announcement
 */
export async function deleteAnnouncement(id: string) {
  await deleteDoc(doc(db, 'announcements', id));
}

/**
 * Create Social Task
 */
export async function createSocialTask(
  title: string,
  platform: 'YouTube' | 'Facebook' | 'Telegram' | 'TikTok' | 'Website',
  rewardPoints: number,
  link: string,
  totalRequired: number,
  createdByUid: string
) {
  await addDoc(collection(db, 'socialTasks'), {
    title,
    platform,
    rewardPoints,
    link,
    totalRequired,
    totalCompleted: 0,
    createdByUid,
    status: 'active',
    createdAt: new Date().toISOString(),
  } as Omit<SocialTask, 'id'>);
}

/**
 * Delete Social Task
 */
export async function deleteSocialTask(id: string) {
  await deleteDoc(doc(db, 'socialTasks', id));
}
