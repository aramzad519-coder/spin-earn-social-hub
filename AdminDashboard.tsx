import React, { useState, useEffect } from 'react';
import {
  Users,
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  Tv,
  Settings as SettingsIcon,
  Search,
  CheckCircle2,
  XCircle,
  Shield,
  Ban,
  Trash2,
  Edit,
  Save,
  Megaphone,
  PlusCircle,
  Coins,
  DollarSign,
  Share2,
  Link,
  Gift,
  ExternalLink,
  Sparkles,
  Clock,
  LogOut,
  AlertCircle,
} from 'lucide-react';
import { collection, onSnapshot, doc, updateDoc, setDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { AdsterraBanner } from '../ads/AdsterraBanner';
import { FlutterAdsterraExporter } from '../ads/FlutterAdsterraExporter';
import { useAuth } from '../../context/AuthContext';
import { UserProfile, WithdrawRequest, DepositRequest, AppSettings, Announcement } from '../../types';
import {
  approveWithdrawal,
  rejectWithdrawal,
  approveDeposit,
  rejectDeposit,
  toggleBlockUser,
  editUserWallet,
  updateSettings,
  createAnnouncement,
  deleteAnnouncement,
} from '../../services/adminService';
import { awardPoints } from '../../services/rewardService';
import { soundFx } from '../../utils/soundEffects';
import { AdminLoginPage } from './AdminLoginPage';

export const AdminDashboard: React.FC = () => {
  const { appSettings, isAdmin, userProfile, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'withdraw' | 'deposit' | 'points' | 'smartlink' | 'settings' | 'announcements'>('overview');

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [withdraws, setWithdraws] = useState<WithdrawRequest[]>([]);
  const [deposits, setDeposits] = useState<DepositRequest[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  // Search filter for users
  const [userSearch, setUserSearch] = useState('');

  // User editing state
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editPoints, setEditPoints] = useState(0);
  const [editBalance, setEditBalance] = useState(0);

  // Bonus Points Form State
  const [selectedTargetUid, setSelectedTargetUid] = useState('');
  const [grantBonusAmount, setGrantBonusAmount] = useState(100);
  const [grantBonusNote, setGrantBonusNote] = useState('Admin Bonus Award');
  const [grantBonusMsg, setGrantBonusMsg] = useState<string | null>(null);

  // Settings form
  const [settingsForm, setSettingsForm] = useState<AppSettings>(appSettings);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState(false);

  // Reject Modal Note
  const [rejectItem, setRejectItem] = useState<{ type: 'withdraw' | 'deposit'; item: WithdrawRequest | DepositRequest } | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  // Announcement form
  const [ancTitle, setAncTitle] = useState('');
  const [ancContent, setAncContent] = useState('');

  // Subscriptions
  useEffect(() => {
    if (!isAdmin) return;

    const unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
      const items: UserProfile[] = [];
      snap.forEach((d) => items.push({ uid: d.id, ...d.data() } as UserProfile));
      setUsers(items);
    });

    const unsubW = onSnapshot(collection(db, 'withdraw'), (snap) => {
      const items: WithdrawRequest[] = [];
      snap.forEach((d) => items.push({ id: d.id, ...d.data() } as WithdrawRequest));
      items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setWithdraws(items);
    });

    const unsubD = onSnapshot(collection(db, 'deposit'), (snap) => {
      const items: DepositRequest[] = [];
      snap.forEach((d) => items.push({ id: d.id, ...d.data() } as DepositRequest));
      items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setDeposits(items);
    });

    const unsubA = onSnapshot(collection(db, 'announcements'), (snap) => {
      const items: Announcement[] = [];
      snap.forEach((d) => items.push({ id: d.id, ...d.data() } as Announcement));
      setAnnouncements(items);
    });

    return () => {
      unsubUsers();
      unsubW();
      unsubD();
      unsubA();
    };
  }, [isAdmin]);

  useEffect(() => {
    setSettingsForm(appSettings);
  }, [appSettings]);

  // Check admin security
  if (!isAdmin) {
    return <AdminLoginPage />;
  }

  // Totals calculation
  const totalUsersCount = users.length;
  const activeUsersCount = users.filter((u) => !u.isBlocked).length;
  const totalPointsIssued = users.reduce((acc, u) => acc + (u.points || 0), 0);
  const totalWithdrawBDT = withdraws
    .filter((w) => w.status === 'approved')
    .reduce((acc, w) => acc + (w.amountTaka || 0), 0);
  const totalDepositBDT = deposits
    .filter((d) => d.status === 'approved')
    .reduce((acc, d) => acc + (d.amountTaka || 0), 0);

  const pendingWithdraws = withdraws.filter((w) => w.status === 'pending');
  const pendingDeposits = deposits.filter((d) => d.status === 'pending');

  const filteredUsers = users.filter(
    (u) =>
      u.displayName?.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email?.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.username?.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.uid.includes(userSearch)
  );

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    soundFx.playClick();
    await updateSettings(settingsForm);
    soundFx.playWin();
    setSettingsSavedMsg(true);
    setTimeout(() => setSettingsSavedMsg(false), 3000);
  };

  const handleGrantBonusPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTargetUid || grantBonusAmount <= 0) return;

    const targetUser = users.find((u) => u.uid === selectedTargetUid);
    if (!targetUser) return;

    soundFx.playClick();
    try {
      await awardPoints(
        targetUser,
        grantBonusAmount,
        'admin_bonus',
        grantBonusNote || 'Admin Bonus Points',
        appSettings.pointRate
      );
      soundFx.playWin();
      setGrantBonusMsg(`✓ Granted +${grantBonusAmount} Points to ${targetUser.displayName}!`);
      setTimeout(() => setGrantBonusMsg(null), 3000);
    } catch (err) {
      console.error('Error granting bonus:', err);
    }
  };

  const handleRejectConfirm = async () => {
    if (!rejectItem) return;
    soundFx.playClick();
    if (rejectItem.type === 'withdraw') {
      await rejectWithdrawal(rejectItem.item as WithdrawRequest, rejectNote || 'Rejected by Admin', appSettings.pointRate);
    } else {
      await rejectDeposit(rejectItem.item as DepositRequest, rejectNote || 'Invalid TxID or Amount');
    }
    setRejectItem(null);
    setRejectNote('');
  };

  const handleAddAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ancTitle || !ancContent) return;
    soundFx.playClick();
    await createAnnouncement(ancTitle, ancContent, 'info');
    soundFx.playWin();
    setAncTitle('');
    setAncContent('');
  };

  return (
    <div id="admin-dashboard-page" className="max-w-7xl mx-auto space-y-6">
      
      {/* Top Admin Navigation Header */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-purple-900 via-indigo-950 to-slate-900 text-white shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-purple-600 text-white flex items-center justify-center shadow-lg shadow-purple-600/30 shrink-0">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-black">Admin Control Panel</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-extrabold uppercase border border-emerald-500/30">
                Logged in as Admin ({userProfile?.email})
              </span>
            </div>
            <p className="text-xs text-purple-200 mt-0.5">
              URL Route: <strong className="font-mono text-amber-400">/admin</strong> • Firebase Authenticated
            </p>
          </div>
        </div>

        {/* Action Pills */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold w-full md:w-auto">
          <button
            id="admin-tab-overview"
            onClick={() => setActiveTab('overview')}
            className={`px-3 py-2 rounded-xl transition-all ${
              activeTab === 'overview' ? 'bg-white text-purple-900 font-black' : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            Dashboard
          </button>
          <button
            id="admin-tab-users"
            onClick={() => setActiveTab('users')}
            className={`px-3 py-2 rounded-xl transition-all ${
              activeTab === 'users' ? 'bg-white text-purple-900 font-black' : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            Users ({totalUsersCount})
          </button>
          <button
            id="admin-tab-withdraw"
            onClick={() => setActiveTab('withdraw')}
            className={`px-3 py-2 rounded-xl transition-all relative ${
              activeTab === 'withdraw' ? 'bg-white text-purple-900 font-black' : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            Withdraws ({pendingWithdraws.length})
            {pendingWithdraws.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-400 inline-block ml-1 animate-ping" />
            )}
          </button>
          <button
            id="admin-tab-deposit"
            onClick={() => setActiveTab('deposit')}
            className={`px-3 py-2 rounded-xl transition-all relative ${
              activeTab === 'deposit' ? 'bg-white text-purple-900 font-black' : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            Deposits ({pendingDeposits.length})
            {pendingDeposits.length > 0 && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block ml-1 animate-ping" />
            )}
          </button>
          <button
            id="admin-tab-points"
            onClick={() => setActiveTab('points')}
            className={`px-3 py-2 rounded-xl transition-all ${
              activeTab === 'points' ? 'bg-white text-purple-900 font-black' : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            Points
          </button>
          <button
            id="admin-tab-smartlink"
            onClick={() => setActiveTab('smartlink')}
            className={`px-3 py-2 rounded-xl transition-all ${
              activeTab === 'smartlink' ? 'bg-white text-purple-900 font-black' : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            Smart Link
          </button>
          <button
            id="admin-tab-settings"
            onClick={() => setActiveTab('settings')}
            className={`px-3 py-2 rounded-xl transition-all ${
              activeTab === 'settings' ? 'bg-white text-purple-900 font-black' : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            Website Settings
          </button>
          <button
            id="admin-tab-announcements"
            onClick={() => setActiveTab('announcements')}
            className={`px-3 py-2 rounded-xl transition-all ${
              activeTab === 'announcements' ? 'bg-white text-purple-900 font-black' : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            Notices
          </button>
          <button
            onClick={() => logout()}
            className="px-3 py-2 rounded-xl bg-red-500/30 hover:bg-red-500/50 text-white font-extrabold flex items-center gap-1"
            title="Log out of Admin Panel"
          >
            <LogOut className="w-3.5 h-3.5" />
            Exit
          </button>
        </div>
      </div>

      {/* DASHBOARD OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-bold">Total Members</span>
              <p className="text-2xl font-black text-slate-900 dark:text-white">{totalUsersCount}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-bold">Active Members</span>
              <p className="text-2xl font-black text-emerald-500">{activeUsersCount}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-bold">Total Points Issued</span>
              <p className="text-2xl font-black text-amber-500">{totalPointsIssued.toLocaleString()}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-bold">Total Paid Out</span>
              <p className="text-2xl font-black text-orange-500">৳{totalWithdrawBDT.toFixed(1)}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-bold">Total Deposited</span>
              <p className="text-2xl font-black text-teal-500">৳{totalDepositBDT.toFixed(1)}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
              <span className="text-slate-400 text-[10px] uppercase font-bold">System Balance</span>
              <p className="text-2xl font-black text-purple-500">৳{(totalDepositBDT - totalWithdrawBDT).toFixed(1)}</p>
            </div>
          </div>

          {/* Quick Pending Items Box */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Pending Withdrawals */}
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <ArrowUpRight className="w-4 h-4 text-orange-500" />
                  Pending Withdrawal Requests ({pendingWithdraws.length})
                </h3>
                <button
                  onClick={() => setActiveTab('withdraw')}
                  className="text-xs text-amber-500 font-bold hover:underline"
                >
                  View All
                </button>
              </div>

              {pendingWithdraws.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">No pending withdrawal requests.</p>
              ) : (
                <div className="space-y-2">
                  {pendingWithdraws.slice(0, 3).map((w) => (
                    <div key={w.id} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{w.userDisplayName} ({w.paymentMethod})</p>
                        <p className="text-[10px] text-slate-400">Mobile: {w.mobileNumber} • {w.accountType}</p>
                      </div>
                      <span className="font-black text-orange-500">৳{w.amountTaka} BDT</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pending Deposits */}
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <ArrowDownLeft className="w-4 h-4 text-emerald-500" />
                  Pending Deposit Verifications ({pendingDeposits.length})
                </h3>
                <button
                  onClick={() => setActiveTab('deposit')}
                  className="text-xs text-amber-500 font-bold hover:underline"
                >
                  View All
                </button>
              </div>

              {pendingDeposits.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">No pending deposit verification requests.</p>
              ) : (
                <div className="space-y-2">
                  {pendingDeposits.slice(0, 3).map((d) => (
                    <div key={d.id} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{d.userDisplayName} ({d.paymentMethod})</p>
                        <p className="text-[10px] text-slate-400">TxID: <span className="font-mono">{d.transactionId}</span></p>
                      </div>
                      <span className="font-black text-emerald-500">৳{d.amountTaka} BDT</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        </div>
      )}

      {/* USER MANAGEMENT TAB */}
      {activeTab === 'users' && (
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <h3 className="font-extrabold text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-purple-500" />
              User Accounts Management ({filteredUsers.length} Users Found)
            </h3>

            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search user name or email..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-500 uppercase text-[10px] font-bold">
                <tr>
                  <th className="p-3 rounded-l-xl">User</th>
                  <th className="p-3">Email / Phone</th>
                  <th className="p-3">Points</th>
                  <th className="p-3">Wallet (BDT)</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 rounded-r-xl text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <img src={u.photoURL} alt="" className="w-8 h-8 rounded-full" />
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">{u.displayName}</p>
                          <p className="text-[10px] text-slate-400">@{u.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-3 text-slate-600 dark:text-slate-300">
                      <p>{u.email}</p>
                      <p className="text-[10px] text-slate-400">{u.phoneNumber || 'No phone'}</p>
                    </td>
                    <td className="p-3 font-bold text-amber-500">
                      {editingUserId === u.uid ? (
                        <input
                          type="number"
                          value={editPoints}
                          onChange={(e) => setEditPoints(Number(e.target.value))}
                          className="w-20 p-1 rounded bg-slate-200 dark:bg-slate-700 font-bold text-slate-900 dark:text-white"
                        />
                      ) : (
                        u.points?.toLocaleString()
                      )}
                    </td>
                    <td className="p-3 font-bold text-emerald-500">
                      {editingUserId === u.uid ? (
                        <input
                          type="number"
                          step="0.5"
                          value={editBalance}
                          onChange={(e) => setEditBalance(Number(e.target.value))}
                          className="w-20 p-1 rounded bg-slate-200 dark:bg-slate-700 font-bold text-slate-900 dark:text-white"
                        />
                      ) : (
                        `৳${u.walletBalance?.toFixed(2)}`
                      )}
                    </td>
                    <td className="p-3">
                      <button
                        onClick={async () => {
                          const newRole = u.role === 'admin' ? 'user' : 'admin';
                          soundFx.playClick();
                          await updateDoc(doc(db, 'users', u.uid), { role: newRole });
                        }}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition-transform hover:scale-105 ${u.role === 'admin' ? 'bg-purple-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'}`}
                        title="Click to toggle Admin role"
                      >
                        {u.role || 'user'}
                      </button>
                    </td>
                    <td className="p-3">
                      {u.isBlocked ? (
                        <span className="px-2 py-0.5 rounded bg-red-500/10 text-red-500 font-bold text-[10px]">
                          Blocked
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-500 font-bold text-[10px]">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {editingUserId === u.uid ? (
                          <button
                            onClick={async () => {
                              soundFx.playWin();
                              await editUserWallet(u.uid, editPoints, editBalance);
                              setEditingUserId(null);
                            }}
                            className="p-1.5 rounded-lg bg-emerald-500 text-white"
                            title="Save changes"
                          >
                            <Save className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              setEditingUserId(u.uid);
                              setEditPoints(u.points || 0);
                              setEditBalance(u.walletBalance || 0);
                            }}
                            className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-300"
                            title="Edit User Points/Wallet"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          onClick={async () => {
                            soundFx.playClick();
                            await toggleBlockUser(u.uid, !!u.isBlocked);
                          }}
                          className={`p-1.5 rounded-lg ${u.isBlocked ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}
                          title={u.isBlocked ? 'Unblock User' : 'Block User'}
                        >
                          <Ban className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* WITHDRAW MANAGEMENT TAB */}
      {activeTab === 'withdraw' && (
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4">
          <h3 className="font-extrabold text-lg text-slate-900 dark:text-white flex items-center gap-2">
            <ArrowUpRight className="w-5 h-5 text-orange-500" />
            Withdrawal Payout Requests Management
          </h3>

          <div className="space-y-3">
            {withdraws.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No withdrawal requests found.</p>
            ) : (
              withdraws.map((w) => (
                <div
                  key={w.id}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-sm text-slate-900 dark:text-white">{w.userDisplayName}</span>
                      <span className="px-2 py-0.5 rounded bg-orange-500/10 text-orange-600 font-extrabold text-[10px]">
                        {w.paymentMethod} ({w.accountType})
                      </span>
                      <span className={`px-2 py-0.5 rounded font-extrabold text-[10px] ${
                        w.status === 'approved' ? 'bg-emerald-500/10 text-emerald-500' : w.status === 'rejected' ? 'bg-red-500/10 text-red-500' : 'bg-amber-500/10 text-amber-500'
                      }`}>
                        {w.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 font-medium">
                      Mobile Number: <strong className="font-mono text-amber-500 text-sm select-all">{w.mobileNumber}</strong>
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Email: {w.userEmail} • Date: {new Date(w.createdAt).toLocaleString()}
                    </p>
                    {w.adminNote && (
                      <p className="text-[11px] text-red-500 font-semibold">Note: {w.adminNote}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end">
                    <div className="text-right">
                      <p className="font-black text-slate-900 dark:text-white text-base">
                        ৳{w.amountTaka.toFixed(2)} BDT
                      </p>
                      <p className="text-[10px] text-amber-500 font-bold">
                        {w.pointsDeducted} Points
                      </p>
                    </div>

                    {w.status === 'pending' && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={async () => {
                            soundFx.playWin();
                            await approveWithdrawal(w);
                          }}
                          className="px-3.5 py-2 rounded-xl bg-emerald-500 text-white font-extrabold text-xs shadow-md hover:bg-emerald-600 flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Approve Payout
                        </button>
                        <button
                          onClick={() => setRejectItem({ type: 'withdraw', item: w })}
                          className="px-3.5 py-2 rounded-xl bg-red-500/10 text-red-500 font-bold text-xs hover:bg-red-500/20 flex items-center gap-1"
                        >
                          <XCircle className="w-4 h-4" />
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* DEPOSIT MANAGEMENT TAB */}
      {activeTab === 'deposit' && (
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4">
          <h3 className="font-extrabold text-lg text-slate-900 dark:text-white flex items-center gap-2">
            <ArrowDownLeft className="w-5 h-5 text-emerald-500" />
            Deposit Verification Requests Management
          </h3>

          <div className="space-y-3">
            {deposits.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No deposit requests found.</p>
            ) : (
              deposits.map((d) => (
                <div
                  key={d.id}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-sm text-slate-900 dark:text-white">{d.userDisplayName}</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 font-extrabold text-[10px]">
                        {d.paymentMethod}
                      </span>
                      <span className={`px-2 py-0.5 rounded font-extrabold text-[10px] ${
                        d.status === 'approved' ? 'bg-emerald-500/10 text-emerald-500' : d.status === 'rejected' ? 'bg-red-500/10 text-red-500' : 'bg-amber-500/10 text-amber-500'
                      }`}>
                        {d.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 font-medium">
                      Transaction ID: <strong className="font-mono text-emerald-500 text-sm select-all">{d.transactionId}</strong>
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Sender Mobile: {d.senderMobile} • Date: {new Date(d.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end">
                    <div className="text-right">
                      <p className="font-black text-emerald-500 text-base">
                        +৳{d.amountTaka.toFixed(2)} BDT
                      </p>
                    </div>

                    {d.status === 'pending' && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={async () => {
                            soundFx.playWin();
                            await approveDeposit(d, appSettings.pointRate);
                          }}
                          className="px-3.5 py-2 rounded-xl bg-emerald-500 text-white font-extrabold text-xs shadow-md hover:bg-emerald-600 flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Verify & Credit
                        </button>
                        <button
                          onClick={() => setRejectItem({ type: 'deposit', item: d })}
                          className="px-3.5 py-2 rounded-xl bg-red-500/10 text-red-500 font-bold text-xs hover:bg-red-500/20 flex items-center gap-1"
                        >
                          <XCircle className="w-4 h-4" />
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* POINT MANAGEMENT TAB */}
      {activeTab === 'points' && (
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <Coins className="w-5 h-5 text-amber-500" />
              Point Economics & Bonus Distribution
            </h3>

            {settingsSavedMsg && (
              <span className="text-xs font-bold text-emerald-500 animate-pulse">
                ✓ Point Settings Saved!
              </span>
            )}
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 space-y-2 border border-slate-200 dark:border-slate-700">
                <label className="block font-bold text-slate-800 dark:text-slate-100">
                  Point Conversion Rate (Points per 1 BDT)
                </label>
                <input
                  type="number"
                  value={settingsForm.pointRate}
                  onChange={(e) => setSettingsForm({ ...settingsForm, pointRate: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 font-bold text-amber-500 text-sm border border-slate-300 dark:border-slate-700"
                />
                <p className="text-[11px] text-slate-400">
                  Example: 200 = 10,000 Points required for 50 BDT withdrawal.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 space-y-2 border border-slate-200 dark:border-slate-700">
                <label className="block font-bold text-slate-800 dark:text-slate-100">
                  Minimum Withdrawal Limit (Points)
                </label>
                <input
                  type="number"
                  value={settingsForm.minWithdrawPoints}
                  onChange={(e) => setSettingsForm({ ...settingsForm, minWithdrawPoints: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 font-bold text-amber-500 text-sm border border-slate-300 dark:border-slate-700"
                />
                <p className="text-[11px] text-slate-400">
                  Equivalent to ৳{(settingsForm.minWithdrawPoints / settingsForm.pointRate).toFixed(2)} BDT.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 space-y-1.5 border border-slate-200 dark:border-slate-700">
                <label className="block font-bold text-slate-800 dark:text-slate-100">Points Per Spin</label>
                <input
                  type="number"
                  value={settingsForm.pointsPerSpin}
                  onChange={(e) => setSettingsForm({ ...settingsForm, pointsPerSpin: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 font-bold text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 space-y-1.5 border border-slate-200 dark:border-slate-700">
                <label className="block font-bold text-slate-800 dark:text-slate-100">Points Per Watch Ad</label>
                <input
                  type="number"
                  value={settingsForm.pointsPerAd}
                  onChange={(e) => setSettingsForm({ ...settingsForm, pointsPerAd: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 font-bold text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 space-y-1.5 border border-slate-200 dark:border-slate-700">
                <label className="block font-bold text-slate-800 dark:text-slate-100">Daily Bonus Check-in Points</label>
                <input
                  type="number"
                  value={settingsForm.dailyRewardPoints}
                  onChange={(e) => setSettingsForm({ ...settingsForm, dailyRewardPoints: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 font-bold text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700"
                />
              </div>
            </div>

            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/20 transition-all"
            >
              Update Point Economics
            </button>
          </form>

          {/* Grant Instant Bonus Tool */}
          <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <h4 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <Gift className="w-5 h-5 text-amber-500" />
              Instant Grant User Bonus Points
            </h4>

            {grantBonusMsg && (
              <p className="text-xs font-bold text-emerald-500 animate-bounce">{grantBonusMsg}</p>
            )}

            <form onSubmit={handleGrantBonusPoints} className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Select User</label>
                <select
                  required
                  value={selectedTargetUid}
                  onChange={(e) => setSelectedTargetUid(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                >
                  <option value="">-- Choose User --</option>
                  {users.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} ({u.email}) - {u.points} Pts
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Bonus Amount (Points)</label>
                <input
                  type="number"
                  required
                  value={grantBonusAmount}
                  onChange={(e) => setGrantBonusAmount(Number(e.target.value))}
                  className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Reason / Description</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={grantBonusNote}
                    onChange={(e) => setGrantBonusNote(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-black text-xs shrink-0 shadow-md"
                  >
                    Grant
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SMART LINK SETTINGS TAB */}
      {activeTab === 'smartlink' && (
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <Link className="w-5 h-5 text-purple-500" />
              Smart Link Network Integration Settings
            </h3>

            {settingsSavedMsg && (
              <span className="text-xs font-bold text-emerald-500 animate-pulse">
                ✓ Smart Link Settings Saved!
              </span>
            )}
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                Active Smart Link URL
              </label>
              <input
                type="url"
                required
                value={settingsForm.smartLinkUrl || ''}
                onChange={(e) => setSettingsForm({ ...settingsForm, smartLinkUrl: e.target.value })}
                className="w-full p-3 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono text-purple-600 dark:text-purple-400 font-bold text-xs border border-slate-200 dark:border-slate-700"
                placeholder="https://www.effectivecpmnetwork.com/..."
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Enter your Adsterra / HilltopAds / Monetag Smart Link destination URL.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Required Session Duration (Seconds)
                </label>
                <input
                  type="number"
                  required
                  value={settingsForm.smartLinkRequiredSeconds || 30}
                  onChange={(e) => setSettingsForm({ ...settingsForm, smartLinkRequiredSeconds: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                />
                <p className="text-[10px] text-slate-400 mt-1">Default: 30 Seconds stay timer required.</p>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Smart Link Reward Points
                </label>
                <input
                  type="number"
                  required
                  value={settingsForm.smartLinkRewardPoints || 10}
                  onChange={(e) => setSettingsForm({ ...settingsForm, smartLinkRewardPoints: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                />
                <p className="text-[10px] text-slate-400 mt-1">Points credited per verified Smart Link session.</p>
              </div>
            </div>

            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-xs shadow-lg shadow-purple-600/30 transition-all"
            >
              Save Smart Link Configuration
            </button>
          </form>

          {/* Smart Link Live Preview Box */}
          <div className="p-4 rounded-2xl bg-slate-900 text-white border border-purple-500/30 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-purple-300">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-400" />
                Live Smart Link Preview
              </span>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded font-mono">
                {settingsForm.smartLinkRequiredSeconds || 30}s Timer Active
              </span>
            </div>
            <p className="text-xs text-slate-300 font-mono break-all bg-slate-950 p-2.5 rounded-xl border border-slate-800">
              {settingsForm.smartLinkUrl || 'https://www.effectivecpmnetwork.com/wx5ie0czf?key=b7b147c4ec50b7de0c6101bb88e26099'}
            </p>
          </div>
        </div>
      )}

      {/* WEBSITE SETTINGS TAB */}
      {activeTab === 'settings' && (
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <SettingsIcon className="w-5 h-5 text-purple-500" />
              Website & Payment Receive Accounts
            </h3>

            {settingsSavedMsg && (
              <span className="text-xs font-bold text-emerald-500 animate-pulse">
                ✓ Global Settings Saved!
              </span>
            )}
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                Website Marquee Notice Text
              </label>
              <textarea
                rows={2}
                value={settingsForm.websiteNotice || ''}
                onChange={(e) => setSettingsForm({ ...settingsForm, websiteNotice: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Daily Spin Limit
                </label>
                <input
                  type="number"
                  value={settingsForm.dailySpinLimit}
                  onChange={(e) => setSettingsForm({ ...settingsForm, dailySpinLimit: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Daily Ads Limit
                </label>
                <input
                  type="number"
                  value={settingsForm.dailyAdLimit}
                  onChange={(e) => setSettingsForm({ ...settingsForm, dailyAdLimit: Number(e.target.value) })}
                  className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Official bKash Number (Personal/Merchant)
                </label>
                <input
                  type="text"
                  value={settingsForm.bkashNumber}
                  onChange={(e) => setSettingsForm({ ...settingsForm, bkashNumber: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Official Nagad Number (Personal/Merchant)
                </label>
                <input
                  type="text"
                  value={settingsForm.nagadNumber}
                  onChange={(e) => setSettingsForm({ ...settingsForm, nagadNumber: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex items-center gap-4 pt-2">
              <label className="flex items-center gap-2 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsForm.maintenanceMode}
                  onChange={(e) => setSettingsForm({ ...settingsForm, maintenanceMode: e.target.checked })}
                  className="w-4 h-4 accent-purple-600"
                />
                <span className="text-red-500">Enable Maintenance Mode</span>
              </label>
            </div>

            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-xs shadow-lg shadow-purple-600/30 transition-all"
            >
              Save Global Configuration
            </button>
          </form>

          {/* Flutter Adsterra Integration Code Exporter */}
          <div className="pt-6 border-t border-slate-200 dark:border-slate-800">
            <FlutterAdsterraExporter />
          </div>
        </div>
      )}

      {/* ANNOUNCEMENTS TAB */}
      {activeTab === 'announcements' && (
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-5">
          <h3 className="font-extrabold text-lg text-slate-900 dark:text-white flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-amber-500" />
            Website Announcements & Notices
          </h3>

          <form onSubmit={handleAddAnnouncement} className="space-y-3">
            <div>
              <label className="block text-xs font-bold mb-1 text-slate-700 dark:text-slate-300">Notice Title</label>
              <input
                type="text"
                required
                placeholder="e.g. bKash Cashout Updated"
                value={ancTitle}
                onChange={(e) => setAncTitle(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1 text-slate-700 dark:text-slate-300">Notice Content</label>
              <textarea
                required
                rows={2}
                placeholder="Enter announcement text for home banner..."
                value={ancContent}
                onChange={(e) => setAncContent(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs shadow-md"
            >
              Publish Notice
            </button>
          </form>

          {/* List */}
          <div className="space-y-2 pt-4 border-t border-slate-200 dark:border-slate-800">
            {announcements.map((a) => (
              <div key={a.id} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{a.title}</p>
                  <p className="text-[11px] text-slate-500">{a.content}</p>
                </div>
                <button
                  onClick={async () => {
                    await deleteAnnouncement(a.id);
                  }}
                  className="p-1.5 text-red-500 hover:bg-red-500/10 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6 space-y-4">
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
              Reject Request Reason
            </h3>
            <textarea
              rows={3}
              placeholder="Enter rejection reason for the user..."
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRejectItem(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500"
              >
                Cancel
              </button>
              <button
                onClick={handleRejectConfirm}
                className="px-4 py-2 rounded-xl bg-red-500 text-white font-extrabold text-xs shadow-md"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Adsterra Banner */}
      <AdsterraBanner locationLabel="Settings Screen" />

    </div>
  );
};
