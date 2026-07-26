import {
  doc,
  collection,
  addDoc,
  updateDoc,
  increment,
  getDocs,
  query,
  where,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import {
  UserProfile,
  WithdrawRequest,
  DepositRequest,
  RewardHistoryItem,
  AdHistoryItem,
  TransactionItem,
  NotificationItem,
} from '../types';

/**
 * Award points to a user for Spin, Ad, Daily Bonus, or Social Task
 */
export async function awardPoints(
  user: UserProfile,
  points: number,
  type: 'spin' | 'ad' | 'daily_reward' | 'social_task' | 'admin_bonus',
  description: string,
  pointRate: number = 200,
  extraDetails?: {
    visitStartTime?: string;
    visitEndTime?: string;
    durationSeconds?: number;
    smartLinkUrl?: string;
  }
) {
  const userRef = doc(db, 'users', user.uid);
  const takaEarned = points / pointRate;

  const updates: Record<string, unknown> = {
    points: increment(points),
    walletBalance: increment(takaEarned),
  };

  if (type === 'spin') {
    updates.dailySpinsCount = increment(1);
  } else if (type === 'ad') {
    updates.dailyAdsCount = increment(1);
  } else if (type === 'daily_reward') {
    const todayStr = new Date().toISOString().split('T')[0];
    updates.lastDailyClaimDate = todayStr;
  }

  // Update user document
  await updateDoc(userRef, updates);

  // Add Reward History log
  await addDoc(collection(db, 'rewardHistory'), {
    uid: user.uid,
    type,
    pointsEarned: points,
    description,
    visitStartTime: extraDetails?.visitStartTime || new Date().toISOString(),
    visitEndTime: extraDetails?.visitEndTime || new Date().toISOString(),
    durationSeconds: extraDetails?.durationSeconds || 30,
    smartLinkUrl: extraDetails?.smartLinkUrl || '',
    createdAt: new Date().toISOString(),
  });

  // Add Ledger Transaction
  await addDoc(collection(db, 'transactions'), {
    uid: user.uid,
    type: 'credit_points',
    amount: points,
    currency: 'points',
    title: `Reward: ${type.toUpperCase()}`,
    description,
    status: 'completed',
    createdAt: new Date().toISOString(),
  } as Omit<TransactionItem, 'id'>);

  // Create Notification
  await addDoc(collection(db, 'notifications'), {
    uid: user.uid,
    title: '🎉 Points Earned!',
    message: `You received +${points} Points (${description})`,
    isRead: false,
    type: 'reward',
    createdAt: new Date().toISOString(),
  } as Omit<NotificationItem, 'id'>);
}

/**
 * Log watched video ad / Smart Link ad visit
 */
export async function recordAdView(
  user: UserProfile,
  adTitle: string,
  pointsEarned: number,
  durationSeconds: number,
  pointRate: number = 200,
  extraDetails?: {
    visitStartTime?: string;
    visitEndTime?: string;
    smartLinkUrl?: string;
  }
) {
  await awardPoints(user, pointsEarned, 'ad', `Smart Link Ad: ${adTitle}`, pointRate, {
    ...extraDetails,
    durationSeconds,
  });

  await addDoc(collection(db, 'adsHistory'), {
    uid: user.uid,
    adTitle,
    pointsEarned,
    durationSeconds,
    visitStartTime: extraDetails?.visitStartTime || new Date().toISOString(),
    visitEndTime: extraDetails?.visitEndTime || new Date().toISOString(),
    smartLinkUrl: extraDetails?.smartLinkUrl || '',
    createdAt: new Date().toISOString(),
  });
}

/**
 * Submit Withdrawal Request
 */
export async function createWithdrawRequest(
  user: UserProfile,
  fullName: string,
  mobileNumber: string,
  pointsToDeduct: number,
  paymentMethod: 'bKash' | 'Nagad',
  accountType: 'Personal' | 'Agent',
  pointRate: number = 200
) {
  if (user.points < pointsToDeduct) {
    throw new Error('Insufficient points balance!');
  }

  const amountTaka = pointsToDeduct / pointRate;
  const userRef = doc(db, 'users', user.uid);

  // Deduct user points
  await updateDoc(userRef, {
    points: increment(-pointsToDeduct),
    walletBalance: increment(-amountTaka),
  });

  // Create withdraw doc
  const withdrawDoc = await addDoc(collection(db, 'withdraw'), {
    uid: user.uid,
    userDisplayName: user.displayName,
    userEmail: user.email,
    fullName,
    mobileNumber,
    pointsDeducted: pointsToDeduct,
    amountTaka,
    paymentMethod,
    accountType,
    status: 'pending',
    createdAt: new Date().toISOString(),
  } as Omit<WithdrawRequest, 'id'>);

  // Log in ledger
  await addDoc(collection(db, 'transactions'), {
    uid: user.uid,
    type: 'withdraw_payout',
    amount: amountTaka,
    currency: 'BDT',
    title: `Withdraw Request (${paymentMethod})`,
    description: `Request for ${amountTaka} BDT to ${mobileNumber} (${accountType})`,
    status: 'pending',
    createdAt: new Date().toISOString(),
  } as Omit<TransactionItem, 'id'>);

  // Create Notification
  await addDoc(collection(db, 'notifications'), {
    uid: user.uid,
    title: '💸 Withdraw Requested',
    message: `Your request for ${amountTaka} BDT via ${paymentMethod} is pending approval.`,
    isRead: false,
    type: 'withdraw',
    createdAt: new Date().toISOString(),
  } as Omit<NotificationItem, 'id'>);

  return withdrawDoc.id;
}

/**
 * Submit Deposit Request
 */
export async function createDepositRequest(
  user: UserProfile,
  amountTaka: number,
  paymentMethod: 'bKash' | 'Nagad',
  senderMobile: string,
  transactionId: string,
  screenshotUrl?: string
) {
  const depositDoc = await addDoc(collection(db, 'deposit'), {
    uid: user.uid,
    userDisplayName: user.displayName,
    userEmail: user.email,
    amountTaka,
    paymentMethod,
    senderMobile,
    transactionId,
    screenshotUrl: screenshotUrl || '',
    status: 'pending',
    createdAt: new Date().toISOString(),
  } as Omit<DepositRequest, 'id'>);

  // Log in ledger
  await addDoc(collection(db, 'transactions'), {
    uid: user.uid,
    type: 'deposit',
    amount: amountTaka,
    currency: 'BDT',
    title: `Deposit Submitted (${paymentMethod})`,
    description: `Deposit ${amountTaka} BDT (TxID: ${transactionId})`,
    status: 'pending',
    createdAt: new Date().toISOString(),
  } as Omit<TransactionItem, 'id'>);

  // Create Notification
  await addDoc(collection(db, 'notifications'), {
    uid: user.uid,
    title: '📥 Deposit Submitted',
    message: `Deposit of ${amountTaka} BDT via ${paymentMethod} is waiting for admin verification.`,
    isRead: false,
    type: 'deposit',
    createdAt: new Date().toISOString(),
  } as Omit<NotificationItem, 'id'>);

  return depositDoc.id;
}
