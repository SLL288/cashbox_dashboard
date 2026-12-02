import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import './App.css'
import { supabase } from './lib/supabase'

type Project = {
  local_project_id: string
  project_name: string
  location: string | null
  active: number
}

type User = {
  local_user_id: string
  username: string
  name: string
  role: 'admin' | 'manager' | 'viewer'
  password: string | null
  active: number
}

type ProjectUser = {
  local_project_id: string
  local_user_id: string
  role_in_project: string
  active: number
}

type TransactionType = 'expense' | 'cash_in' | 'exchange' | 'transfer'

type Transaction = {
  local_transaction_id: string
  transaction_no: string
  local_project_id: string
  date: string
  type: TransactionType
  amount: number
  currency: 'USD' | 'LRD'
  category: string
  note: string | null
  area: string | null
  from_currency: string | null
  from_amount: number | null
  to_currency: string | null
  to_amount: number | null
  exchange_rate: number | null
  change_usd: number | null
  change_lrd: number | null
  photo_uri: string | null
  transfer_to_user_id: string | null
  transfer_from_user_id: string | null
  linked_transaction_id: string | null
  active: number
  created_by: string
  created_at_local: string
  updated_at_local: string | null
  sync_status: string
}

type DailyCash = {
  id?: number
  local_daily_id: string
  local_project_id: string
  local_user_id: string | null
  date: string
  initial_usd: number
  initial_lrd: number
  actual_usd: number | null
  actual_lrd: number | null
  note: string | null
  created_by: string | null
  created_at_local?: string | null
  updated_at_local?: string | null
}

type DaySummary = {
  initialUsd: number
  initialLrd: number
  inUsd: number
  inLrd: number
  outUsd: number
  outLrd: number
  exchangeInUsd: number
  exchangeInLrd: number
  exchangeOutUsd: number
  exchangeOutLrd: number
  expectedUsd: number
  expectedLrd: number
  balanceUsd: number
  balanceLrd: number
  actualCount: number
  actualComplete: boolean
  peopleCount: number
}

type PhotoPreview = {
  item: Transaction
  previewUrl: string
}

type DailyChartRow = {
  day: string
  inUsd: number
  outUsd: number
  inLrd: number
  outLrd: number
  count: number
}

type CategoryChartRow = {
  category: string
  usd: number
  lrd: number
  count: number
}

type CategoryExpenseTotal = {
  category: string
  usd: number
  lrd: number
  count: number
}

type AreaExpenseRow = {
  area: string
  usd: number
  lrd: number
  count: number
}

type TypeChartRow = {
  type: TransactionType
  count: number
}

type ManagerBalance = {
  key: string
  projectId: string
  userId: string
  projectName: string
  managerName: string
  expectedUsd: number
  expectedLrd: number
  balanceUsd: number
  balanceLrd: number
  hasActual: boolean
}

type BalanceSnapshot = {
  date: string
  expectedUsd: number
  expectedLrd: number
  balanceUsd: number
  balanceLrd: number
  actualCount: number
  peopleCount: number
  managers: ManagerBalance[]
}

const PHOTO_BUCKET = 'transaction-photos'

const T = {
  title: '\u4f1a\u8ba1\u660e\u7ec6\u5de5\u4f5c\u53f0',
  refresh: '\u5237\u65b0',
  refreshing: '\u5237\u65b0\u4e2d',
  exportCsv: '\u5bfc\u51fa CSV',
  readFailed: 'Supabase \u8bfb\u53d6\u5931\u8d25\uff1a',
  project: '\u9879\u76ee',
  allProjects: '\u5168\u90e8\u9879\u76ee',
  person: '\u4eba\u5458',
  allPeople: '\u5168\u90e8\u4eba\u5458',
  month: '\u6708\u4efd',
  search: '\u641c\u7d22',
  searchPlaceholder: '\u7c7b\u522b\u3001\u5907\u6ce8\u3001\u5730\u70b9\u3001\u7c7b\u578b',
  income: '\u6536\u5165',
  transferIncome: '\u8f6c\u5165',
  expenseTransfer: '\u652f\u51fa/\u8f6c\u8d26',
  transferOnly: '\u8f6c\u8d26',
  expenseCompare: '\u652f\u51fa\u5bf9\u6bd4',
  areaCompare: '\u5916\u56f4 / \u77ff\u533a',
  categoryCompare: '\u7c7b\u522b\u5bf9\u6bd4',
  categoryExpenseTotals: '\u5206\u7c7b\u652f\u51fa\u5408\u8ba1',
  currentFilter: '\u6309\u5f53\u524d\u7b5b\u9009',
  internalTransfer: '\u5185\u90e8\u8f6c\u8d26',
  other: '\u5176\u4ed6',
  exchangeIn: '\u5151\u6362\u5165',
  exchangeOut: '\u5151\u6362\u51fa',
  dailyOverview: '\u6bcf\u65e5\u6c47\u603b',
  days: '\u5929',
  records: '\u7b14\u8bb0\u5f55',
  recordsShort: '\u7b14',
  initial: '\u521d\u59cb',
  expected: '\u5e94\u6709',
  actualBalance: '\u5b9e\u70b9/\u4f59\u989d',
  notEntered: '\u672a\u5f55\u5165',
  actualNotEntered: '\u5b9e\u70b9\u672a\u5f55\u5165',
  cashboxBalance: '\u94b1\u7bb1\u4f59\u989d',
  latestBalance: '\u6700\u65b0\u4f59\u989d',
  calculatedBalance: '\u5e94\u6709\u4f59\u989d',
  realBalance: '\u5b9e\u70b9/\u5b9e\u65f6\u4f59\u989d',
  managerBalances: '\u7ecf\u7406\u4f59\u989d',
  latestDate: '\u622a\u81f3',
  actualEnteredCount: '\u5df2\u5f55\u5165\u5b9e\u70b9',
  liveBalanceHint: '\u5f53\u524d\u72b6\u6001\uff0c\u4e0d\u53d7\u6708\u4efd\u548c\u641c\u7d22\u5f71\u54cd',
  browserTime: '\u6d4f\u89c8\u5668\u65f6\u95f4',
  dataDate: '\u6570\u636e\u65e5\u671f',
  timezone: '\u65f6\u533a',
  noBalanceData: '\u5f53\u524d\u7b5b\u9009\u6682\u65e0\u4f59\u989d\u6570\u636e',
  noData: '\u8fd9\u4e2a\u6708\u6682\u65e0\u8bb0\u5f55',
  time: '\u65f6\u95f4',
  createdTime: '\u5f55\u5165\u65f6\u95f4',
  creator: '\u5f55\u5165\u4eba',
  type: '\u7c7b\u578b',
  amount: '\u91d1\u989d',
  category: '\u7c7b\u522b',
  area: '\u5730\u70b9',
  change: '\u627e\u96f6',
  note: '\u5907\u6ce8',
  photo: '\u7167\u7247',
  sync: '\u540c\u6b65',
  hasPhoto: '\u6709',
  loadingPhoto: '\u52a0\u8f7d\u4e2d',
  viewPhoto: '\u67e5\u770b\u7167\u7247',
  downloadPhoto: '\u4e0b\u8f7d\u7167\u7247',
  close: '\u5173\u95ed',
  photoUnavailable: '\u7167\u7247\u6682\u65f6\u65e0\u6cd5\u6253\u5f00',
  expense: '\u652f\u51fa',
  cashIn: '\u73b0\u91d1\u6536\u5165',
  exchange: '\u8d27\u5e01\u5151\u6362',
  transfer: '\u7ecf\u7406\u8f6c\u8d26',
}

const currentMonth = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

const money = (value: number | null | undefined) =>
  Number(value ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function normalizeDate(value: string | null | undefined) {
  const text = String(value ?? '')
  const match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (match) return `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`
  const parsed = new Date(text)
  if (Number.isNaN(parsed.getTime())) return text.slice(0, 10)
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`
}

function normalizeMonth(value: string | null | undefined) {
  return normalizeDate(value).slice(0, 7)
}

function formatTime(value: string | null | undefined) {
  const parsed = new Date(String(value ?? ''))
  if (Number.isNaN(parsed.getTime())) return ''
  return parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function formatDateTime(value: string | null | undefined) {
  const parsed = new Date(String(value ?? ''))
  if (Number.isNaN(parsed.getTime())) return ''
  return parsed.toLocaleString()
}

function browserClockText() {
  return new Date().toLocaleString([], {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function browserDateText() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function browserTimezoneText() {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local'
  const offsetMinutes = -new Date().getTimezoneOffset()
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const absolute = Math.abs(offsetMinutes)
  return `${timezone} UTC${sign}${String(Math.floor(absolute / 60)).padStart(2, '0')}:${String(absolute % 60).padStart(2, '0')}`
}

function getPhotoPath(uri: string | null | undefined) {
  const text = String(uri ?? '')
  if (!text) return ''
  if (text.startsWith('storage://')) return text.replace('storage://', '')
  return text
}

async function resolvePhotoUrl(uri: string | null | undefined, size: 'thumb' | 'preview' | 'original' = 'preview') {
  const text = String(uri ?? '')
  if (!text) return ''
  if (text.startsWith('http://') || text.startsWith('https://')) return text
  const path = getPhotoPath(text)
  if (!path || path.startsWith('file://')) return ''
  const transform = size === 'thumb'
    ? { width: 96, height: 96, resize: 'cover' as const, quality: 55 }
    : size === 'preview'
      ? { width: 1200, height: 900, resize: 'contain' as const, quality: 70 }
      : undefined
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrl(path, 60 * 60, transform ? { transform } : undefined)
  if (error) throw error
  return data.signedUrl
}

function typeLabel(type: TransactionType) {
  if (type === 'expense') return T.expense
  if (type === 'cash_in') return T.cashIn
  if (type === 'exchange') return T.exchange
  return T.transfer
}

// Expenses and cash receipts can store USD and LRD in separate payment fields.
function paymentAmounts(row: Transaction) {
  if ((row.type === 'expense' || row.type === 'cash_in') && (row.from_currency === 'USD' || row.to_currency === 'LRD')) {
    return {
      usd: row.from_currency === 'USD' ? Number(row.from_amount) || 0 : 0,
      lrd: row.to_currency === 'LRD' ? Number(row.to_amount) || 0 : 0,
    }
  }
  return {
    usd: row.currency === 'USD' ? Number(row.amount) || 0 : 0,
    lrd: row.currency === 'LRD' ? Number(row.amount) || 0 : 0,
  }
}

function amountText(item: Transaction) {
  if (item.type === 'exchange') {
    return `${item.from_currency ?? ''} ${money(item.from_amount)} -> ${item.to_currency ?? ''} ${money(item.to_amount)}`
  }
  const sign = item.type === 'cash_in' ? '+' : '-'
  const { usd, lrd } = paymentAmounts(item)
  const parts = [usd ? `${sign}USD ${money(usd)}` : '', lrd ? `${sign}LRD ${money(lrd)}` : ''].filter(Boolean)
  return parts.join(' / ') || `${sign}${item.currency} ${money(item.amount)}`
}

function addFlow(row: Transaction, target: { inUsd: number; outUsd: number; inLrd: number; outLrd: number }) {
  if (row.type === 'cash_in') {
    const { usd, lrd } = paymentAmounts(row)
    target.inUsd += usd
    target.inLrd += lrd
  }
  if (row.type === 'expense' || row.type === 'transfer') {
    const { usd, lrd } = paymentAmounts(row)
    target.outUsd += usd
    target.outLrd += lrd
  }
  if (row.type === 'expense') {
    target.inUsd += Number(row.change_usd) || 0
    target.inLrd += Number(row.change_lrd) || 0
  }
  if (row.type === 'exchange') {
    if (row.from_currency === 'USD') target.outUsd += Number(row.from_amount) || 0
    if (row.from_currency === 'LRD') target.outLrd += Number(row.from_amount) || 0
    if (row.to_currency === 'USD') target.inUsd += Number(row.to_amount) || 0
    if (row.to_currency === 'LRD') target.inLrd += Number(row.to_amount) || 0
  }
}

function blankSummary(): DaySummary {
  return {
    initialUsd: 0,
    initialLrd: 0,
    inUsd: 0,
    inLrd: 0,
    outUsd: 0,
    outLrd: 0,
    exchangeInUsd: 0,
    exchangeInLrd: 0,
    exchangeOutUsd: 0,
    exchangeOutLrd: 0,
    expectedUsd: 0,
    expectedLrd: 0,
    balanceUsd: 0,
    balanceLrd: 0,
    actualCount: 0,
    actualComplete: false,
    peopleCount: 0,
  }
}

function addToSummary(total: DaySummary, row: Transaction) {
  if (row.type === 'cash_in') {
    const { usd, lrd } = paymentAmounts(row)
    total.inUsd += usd
    total.inLrd += lrd
  }
  if (row.type === 'expense' || row.type === 'transfer') {
    const { usd, lrd } = paymentAmounts(row)
    total.outUsd += usd
    total.outLrd += lrd
  }
  if (row.type === 'expense') {
    total.inUsd += Number(row.change_usd) || 0
    total.inLrd += Number(row.change_lrd) || 0
  }
  if (row.type === 'exchange') {
    if (row.from_currency === 'USD') total.exchangeOutUsd += Number(row.from_amount) || 0
    if (row.from_currency === 'LRD') total.exchangeOutLrd += Number(row.from_amount) || 0
    if (row.to_currency === 'USD') total.exchangeInUsd += Number(row.to_amount) || 0
    if (row.to_currency === 'LRD') total.exchangeInLrd += Number(row.to_amount) || 0
  }
  return total
}

function cashOwner(row: DailyCash) {
  return row.local_user_id ?? row.created_by ?? ''
}

function cashTimestamp(row: DailyCash) {
  const parsed = new Date(String(row.updated_at_local ?? row.created_at_local ?? '')).getTime()
  return Number.isNaN(parsed) ? 0 : parsed
}

function isNewerCashRow(next: DailyCash, current: DailyCash) {
  const nextTime = cashTimestamp(next)
  const currentTime = cashTimestamp(current)
  if (nextTime !== currentTime) return nextTime > currentTime
  return Number(next.id ?? 0) > Number(current.id ?? 0)
}

function cashKey(projectId: string, userId: string) {
  return `${projectId}::${userId}`
}

function buildSyntheticCash(projectId: string, date: string, userId: string, initialUsd: number, initialLrd: number): DailyCash {
  return {
    local_daily_id: '',
    local_project_id: projectId,
    local_user_id: userId,
    date,
    initial_usd: initialUsd,
    initial_lrd: initialLrd,
    actual_usd: null,
    actual_lrd: null,
    note: null,
    created_by: userId,
    created_at_local: '',
    updated_at_local: null,
  }
}

function summaryForRows(rows: Transaction[]) {
  return rows.reduce(addToSummary, blankSummary())
}

function expectedBalance(cash: DailyCash, rows: Transaction[]) {
  const summary = summaryForRows(rows)
  return {
    usd: Number(cash.initial_usd) + summary.inUsd + summary.exchangeInUsd - summary.outUsd - summary.exchangeOutUsd,
    lrd: Number(cash.initial_lrd) + summary.inLrd + summary.exchangeInLrd - summary.outLrd - summary.exchangeOutLrd,
  }
}

function carryForwardCash(projectId: string, date: string, userId: string, allCashRows: DailyCash[], allRows: Transaction[]) {
  const previous = allCashRows
    .filter((row) => row.local_project_id === projectId && cashOwner(row) === userId && normalizeDate(row.date) < date)
    .sort((a, b) => {
      const dateCompare = normalizeDate(b.date).localeCompare(normalizeDate(a.date))
      if (dateCompare !== 0) return dateCompare
      if (cashTimestamp(b) !== cashTimestamp(a)) return cashTimestamp(b) - cashTimestamp(a)
      return Number(b.id ?? 0) - Number(a.id ?? 0)
    })[0]
  if (!previous) return buildSyntheticCash(projectId, date, userId, 0, 0)

  const previousDate = normalizeDate(previous.date)
  const previousRows = allRows.filter((row) =>
    row.local_project_id === projectId &&
    row.created_by === userId &&
    normalizeDate(row.date) === previousDate &&
    row.active === 1
  )
  const balance = expectedBalance(previous, previousRows)
  return buildSyntheticCash(projectId, date, userId, previous.actual_usd ?? balance.usd, previous.actual_lrd ?? balance.lrd)
}

function cashForDateOrCarryForward(projectId: string, date: string, userId: string, allCashRows: DailyCash[], allRows: Transaction[]) {
  const current = allCashRows
    .filter((row) => row.local_project_id === projectId && cashOwner(row) === userId && normalizeDate(row.date) === date)
    .sort((a, b) => {
      if (cashTimestamp(b) !== cashTimestamp(a)) return cashTimestamp(b) - cashTimestamp(a)
      return Number(b.id ?? 0) - Number(a.id ?? 0)
    })[0]
  return current ?? carryForwardCash(projectId, date, userId, allCashRows, allRows)
}

function applyCashToSummary(total: DaySummary, cashRows: DailyCash[], rows: Transaction[], assignedKeys: string[], allCashRows: DailyCash[], allRows: Transaction[], date: string) {
  const transactionKeys = new Set(rows.map((row) => cashKey(row.local_project_id, row.created_by)))
  const cashByUser = new Map<string, DailyCash>()
  cashRows.forEach((row) => {
    const owner = cashOwner(row)
    if (!owner) return
    const key = cashKey(row.local_project_id, owner)
    const current = cashByUser.get(key)
    if (!current || isNewerCashRow(row, current)) cashByUser.set(key, row)
  })
  new Set([...assignedKeys, ...transactionKeys]).forEach((key) => {
    if (!cashByUser.has(key)) {
      const [projectId, userId] = key.split('::')
      cashByUser.set(key, carryForwardCash(projectId, date, userId, allCashRows, allRows))
    }
  })

  total.initialUsd = 0
  total.initialLrd = 0
  total.expectedUsd = 0
  total.expectedLrd = 0
  total.balanceUsd = 0
  total.balanceLrd = 0
  total.actualCount = 0
  total.peopleCount = cashByUser.size
  total.actualComplete = false

  for (const [key, cash] of cashByUser) {
    const [cashProjectId, owner] = key.split('::')
    const userRows = rows.filter((row) => row.local_project_id === cashProjectId && row.created_by === owner)
    const expected = expectedBalance(cash, userRows)
    const hasActual = cash.actual_usd !== null && cash.actual_lrd !== null
    total.initialUsd += Number(cash.initial_usd) || 0
    total.initialLrd += Number(cash.initial_lrd) || 0
    total.expectedUsd += expected.usd
    total.expectedLrd += expected.lrd
    if (hasActual) total.actualCount += 1
    total.balanceUsd += cash.actual_usd ?? expected.usd
    total.balanceLrd += cash.actual_lrd ?? expected.lrd
  }
  total.actualComplete = total.peopleCount > 0 && total.actualCount === total.peopleCount
  return total
}

function buildBalanceSnapshot(params: {
  allowedProjectIds: Set<string>
  projectId: string
  userId: string
  asOfDate: string
  transactions: Transaction[]
  dailyCash: DailyCash[]
  projectUsers: ProjectUser[]
  users: User[]
  projects: Project[]
}): BalanceSnapshot | null {
  const scopedTransactions = params.transactions.filter((row) => {
    if (row.active !== 1) return false
    if (!params.allowedProjectIds.has(row.local_project_id)) return false
    if (params.projectId !== 'all' && row.local_project_id !== params.projectId) return false
    if (params.userId !== 'all' && row.created_by !== params.userId) return false
    if (normalizeDate(row.date) > params.asOfDate) return false
    return true
  })
  const scopedCash = params.dailyCash.filter((row) => {
    const owner = cashOwner(row)
    if (!params.allowedProjectIds.has(row.local_project_id)) return false
    if (params.projectId !== 'all' && row.local_project_id !== params.projectId) return false
    if (params.userId !== 'all' && owner !== params.userId) return false
    if (normalizeDate(row.date) > params.asOfDate) return false
    return true
  })

  const targetProjectIds = params.projectId !== 'all'
    ? [params.projectId]
    : params.projects.filter((project) => params.allowedProjectIds.has(project.local_project_id)).map((project) => project.local_project_id)
  const keys = new Set<string>()
  params.projectUsers
    .filter((assignment) => assignment.active === 1 && targetProjectIds.includes(assignment.local_project_id))
    .filter((assignment) => params.userId === 'all' || assignment.local_user_id === params.userId)
    .filter((assignment) => params.users.find((user) => user.local_user_id === assignment.local_user_id)?.role !== 'viewer')
    .forEach((assignment) => keys.add(cashKey(assignment.local_project_id, assignment.local_user_id)))
  scopedTransactions
    .filter((row) => normalizeDate(row.date) === params.asOfDate)
    .forEach((row) => keys.add(cashKey(row.local_project_id, row.created_by)))
  scopedCash
    .filter((row) => normalizeDate(row.date) === params.asOfDate)
    .forEach((row) => {
      const owner = cashOwner(row)
      if (owner) keys.add(cashKey(row.local_project_id, owner))
    })

  const managers = Array.from(keys).map((key) => {
    const [cashProjectId, owner] = key.split('::')
    const cash = cashForDateOrCarryForward(cashProjectId, params.asOfDate, owner, scopedCash, scopedTransactions)
    const rows = scopedTransactions.filter((row) =>
      row.active === 1 &&
      row.local_project_id === cashProjectId &&
      row.created_by === owner &&
      normalizeDate(row.date) === params.asOfDate
    )
    const expected = expectedBalance(cash, rows)
    return {
      key,
      projectId: cashProjectId,
      userId: owner,
      projectName: params.projects.find((project) => project.local_project_id === cashProjectId)?.project_name ?? cashProjectId,
      managerName: params.users.find((user) => user.local_user_id === owner)?.name ?? owner,
      expectedUsd: expected.usd,
      expectedLrd: expected.lrd,
      balanceUsd: cash.actual_usd ?? expected.usd,
      balanceLrd: cash.actual_lrd ?? expected.lrd,
      hasActual: cash.actual_usd !== null && cash.actual_lrd !== null,
    }
  }).sort((a, b) => a.projectName.localeCompare(b.projectName) || a.managerName.localeCompare(b.managerName))

  return {
    date: params.asOfDate,
    expectedUsd: managers.reduce((total, item) => total + item.expectedUsd, 0),
    expectedLrd: managers.reduce((total, item) => total + item.expectedLrd, 0),
    balanceUsd: managers.reduce((total, item) => total + item.balanceUsd, 0),
    balanceLrd: managers.reduce((total, item) => total + item.balanceLrd, 0),
    actualCount: managers.filter((item) => item.hasActual).length,
    peopleCount: managers.length,
    managers,
  }
}

function escapeCsv(value: string | number | null | undefined) {
  const text = String(value ?? '')
  return `"${text.replaceAll('"', '""')}"`
}

function downloadCsv(rows: Transaction[], projects: Project[], users: User[], month: string) {
  const projectName = (id: string) => projects.find((project) => project.local_project_id === id)?.project_name ?? id
  const userName = (id: string) => users.find((user) => user.local_user_id === id)?.name ?? id
  const header = [T.createdTime, T.amount, T.category, T.area, T.change, T.note, T.photo, T.project, T.creator, T.type, T.sync]
  const body = rows.map((row) => [
    formatDateTime(row.created_at_local || row.date),
    amountText(row),
    row.category,
    row.area ?? '',
    Number(row.change_usd || row.change_lrd) ? `USD ${money(row.change_usd)} / LRD ${money(row.change_lrd)}` : '',
    row.note ?? '',
    row.photo_uri ? T.hasPhoto : '',
    projectName(row.local_project_id),
    userName(row.created_by),
    typeLabel(row.type),
    row.sync_status,
  ])
  const csv = [header, ...body].map((line) => line.map(escapeCsv).join(',')).join('\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `cashbox-${month}.csv`
  anchor.click()
  URL.revokeObjectURL(url)
}

async function downloadPhoto(preview: PhotoPreview) {
  const originalUrl = await resolvePhotoUrl(preview.item.photo_uri, 'original')
  const response = await fetch(originalUrl || preview.previewUrl)
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${preview.item.transaction_no || preview.item.local_transaction_id}.jpg`
  anchor.click()
  URL.revokeObjectURL(url)
}

function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [loginName, setLoginName] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [projects, setProjects] = useState<Project[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [projectUsers, setProjectUsers] = useState<ProjectUser[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [dailyCash, setDailyCash] = useState<DailyCash[]>([])
  const [projectId, setProjectId] = useState('all')
  const [userId, setUserId] = useState('all')
  const [month, setMonth] = useState(currentMonth())
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [openDays, setOpenDays] = useState<Record<string, boolean>>({})
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({})
  const [photoPreview, setPhotoPreview] = useState<PhotoPreview | null>(null)
  const [browserNow, setBrowserNow] = useState(browserClockText())
  const [browserDate, setBrowserDate] = useState(browserDateText())

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const [projectResult, userResult, projectUserResult, transactionResult, dailyCashResult] = await Promise.all([
      supabase.from('projects').select('*').order('project_name'),
      supabase.from('users').select('*').order('name'),
      supabase.from('project_users').select('*').eq('active', 1),
      supabase.from('transactions').select('*').eq('active', 1).order('date', { ascending: false }).limit(3000),
      supabase.from('daily_cash').select('*').order('date', { ascending: false }).limit(3000),
    ])
    setLoading(false)
    const firstError = projectResult.error || userResult.error || projectUserResult.error || transactionResult.error || dailyCashResult.error
    if (firstError) {
      setError(firstError.message)
      return
    }
    setProjects((projectResult.data ?? []) as Project[])
    setUsers((userResult.data ?? []) as User[])
    setProjectUsers((projectUserResult.data ?? []) as ProjectUser[])
    setTransactions((transactionResult.data ?? []) as Transaction[])
    setDailyCash((dailyCashResult.data ?? []) as DailyCash[])
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0)
    return () => window.clearTimeout(timer)
  }, [load])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setBrowserNow(browserClockText())
      setBrowserDate(browserDateText())
    }, 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const allowedProjectIds = useMemo(() => {
    if (!currentUser) return new Set<string>()
    if (currentUser.role === 'admin') return new Set(projects.map((project) => project.local_project_id))
    return new Set(projectUsers.filter((item) => item.local_user_id === currentUser.local_user_id).map((item) => item.local_project_id))
  }, [currentUser, projectUsers, projects])

  const visibleProjects = useMemo(() => projects.filter((project) => allowedProjectIds.has(project.local_project_id)), [allowedProjectIds, projects])

  const visibleUsers = useMemo(() => {
    if (currentUser?.role === 'admin') return users
    const ids = new Set(projectUsers.filter((item) => allowedProjectIds.has(item.local_project_id)).map((item) => item.local_user_id))
    return users.filter((user) => ids.has(user.local_user_id))
  }, [allowedProjectIds, currentUser, projectUsers, users])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return transactions.filter((item) => {
      if (!allowedProjectIds.has(item.local_project_id)) return false
      if (projectId !== 'all' && item.local_project_id !== projectId) return false
      if (userId !== 'all' && item.created_by !== userId) return false
      if (month && normalizeMonth(item.date) !== month) return false
      if (!term) return true
      return [item.transaction_no, item.category, item.note, item.area, typeLabel(item.type)].some((value) =>
        String(value ?? '').toLowerCase().includes(term),
      )
    })
  }, [allowedProjectIds, month, projectId, search, transactions, userId])

  const summary = useMemo(() => filtered.reduce(addToSummary, blankSummary()), [filtered])

  const incomingSummary = useMemo(() => {
    return filtered
      .filter((row) => row.type === 'cash_in')
      .reduce((totals, row) => {
        const isTransferIncome = Boolean(row.transfer_from_user_id) || row.category === '\u7ecf\u7406\u8f6c\u5165'
        const target = isTransferIncome ? totals.transfer : totals.income
        const { usd, lrd } = paymentAmounts(row)
        target.usd += usd
        target.lrd += lrd
        return totals
      }, {
        income: { usd: 0, lrd: 0 },
        transfer: { usd: 0, lrd: 0 },
      })
  }, [filtered])

  const outgoingSummary = useMemo(() => {
    return filtered.reduce((totals, row) => {
      if (row.type !== 'expense' && row.type !== 'transfer') return totals
      const target = row.type === 'expense' ? totals.expense : totals.transfer
      const { usd, lrd } = paymentAmounts(row)
      target.usd += usd
      target.lrd += lrd
      return totals
    }, {
      expense: { usd: 0, lrd: 0 },
      transfer: { usd: 0, lrd: 0 },
    })
  }, [filtered])

  const dailyChart = useMemo(() => {
    const map = new Map<string, DailyChartRow>()
    filtered.forEach((row) => {
      const day = normalizeDate(row.date)
      const item = map.get(day) ?? { day, inUsd: 0, outUsd: 0, inLrd: 0, outLrd: 0, count: 0 }
      addFlow(row, item)
      item.count += 1
      map.set(day, item)
    })
    return Array.from(map.values()).sort((a, b) => a.day.localeCompare(b.day))
  }, [filtered])

  const categoryChart = useMemo(() => {
    const map = new Map<string, CategoryChartRow>()
    filtered
      .filter((row) => row.type === 'expense' || row.type === 'cash_in' || row.type === 'transfer')
      .forEach((row) => {
        const item = map.get(row.category) ?? { category: row.category, usd: 0, lrd: 0, count: 0 }
        const { usd, lrd } = paymentAmounts(row)
        item.usd += usd
        item.lrd += lrd
        item.count += 1
        map.set(row.category, item)
      })
    return Array.from(map.values()).sort((a, b) => b.count - a.count).slice(0, 10)
  }, [filtered])

  const categoryExpenseTotals = useMemo(() => {
    const map = new Map<string, CategoryExpenseTotal>()
    filtered
      .filter((row) => row.type === 'expense' || row.type === 'transfer')
      .forEach((row) => {
        const category = row.type === 'transfer' ? T.internalTransfer : row.category.trim() || T.other
        const item = map.get(category) ?? { category, usd: 0, lrd: 0, count: 0 }
        const { usd, lrd } = paymentAmounts(row)
        item.usd += usd
        item.lrd += lrd
        item.count += 1
        map.set(category, item)
      })
    return Array.from(map.values()).sort((a, b) =>
      (b.usd + b.lrd) - (a.usd + a.lrd) || b.count - a.count || a.category.localeCompare(b.category),
    )
  }, [filtered])

  const areaExpenseChart = useMemo(() => {
    const map = new Map<string, AreaExpenseRow>()
    filtered
      .filter((row) => row.type === 'expense')
      .forEach((row) => {
        const area = row.area || '\u672a\u586b\u5199'
        const item = map.get(area) ?? { area, usd: 0, lrd: 0, count: 0 }
        const { usd, lrd } = paymentAmounts(row)
        item.usd += usd
        item.lrd += lrd
        item.count += 1
        map.set(area, item)
      })
    const preferred = ['\u5916\u56f4', '\u77ff\u533a']
    return Array.from(map.values()).sort((a, b) => {
      const order = preferred.indexOf(a.area) - preferred.indexOf(b.area)
      if (preferred.includes(a.area) || preferred.includes(b.area)) return order
      return b.count - a.count
    })
  }, [filtered])

  const typeChart = useMemo(() => {
    const map = new Map<TransactionType, number>()
    filtered.forEach((row) => map.set(row.type, (map.get(row.type) ?? 0) + 1))
    return Array.from(map.entries()).map(([type, count]) => ({ type, count }))
  }, [filtered])

  const filteredDailyCash = useMemo(() => {
    return dailyCash.filter((item) => {
      if (projectId !== 'all' && item.local_project_id !== projectId) return false
      if (!allowedProjectIds.has(item.local_project_id)) return false
      if (userId !== 'all' && cashOwner(item) !== userId) return false
      if (month && normalizeMonth(item.date) !== month) return false
      return true
    })
  }, [allowedProjectIds, dailyCash, month, projectId, userId])

  useEffect(() => {
    let mounted = true
    const rowsWithPhotos = filtered.filter((item) => item.photo_uri && !photoUrls[item.local_transaction_id])
    if (!rowsWithPhotos.length) return undefined

    Promise.all(
      rowsWithPhotos.map(async (item) => {
        try {
          return [item.local_transaction_id, await resolvePhotoUrl(item.photo_uri, 'thumb')] as const
        } catch {
          return [item.local_transaction_id, ''] as const
        }
      }),
    ).then((entries) => {
      if (!mounted) return
      setPhotoUrls((current) => {
        const next = { ...current }
        entries.forEach(([id, url]) => {
          next[id] = url
        })
        return next
      })
    })

    return () => {
      mounted = false
    }
  }, [filtered, photoUrls])

  const dayGroups = useMemo(() => {
    const map = new Map<string, { day: string; rows: Transaction[]; cashRows: DailyCash[]; summary: DaySummary }>()
    filtered.forEach((row) => {
      const day = normalizeDate(row.date)
      const group = map.get(day) ?? { day, rows: [], cashRows: [], summary: blankSummary() }
      group.rows.push(row)
      addToSummary(group.summary, row)
      map.set(day, group)
    })
    filteredDailyCash.forEach((cash) => {
      const day = normalizeDate(cash.date)
      const group = map.get(day) ?? { day, rows: [], cashRows: [], summary: blankSummary() }
      group.cashRows.push(cash)
      map.set(day, group)
    })
    map.forEach((group) => {
      group.rows.sort((a, b) => (a.created_at_local || a.date).localeCompare(b.created_at_local || b.date))
      const groupProjectIds = new Set(
        projectId !== 'all'
          ? [projectId]
          : [...group.rows.map((row) => row.local_project_id), ...group.cashRows.map((row) => row.local_project_id)]
      )
      const assignedKeys = projectUsers
        .filter((assignment) => assignment.active === 1 && groupProjectIds.has(assignment.local_project_id))
        .filter((assignment) => userId === 'all' || assignment.local_user_id === userId)
        .filter((assignment) => users.find((user) => user.local_user_id === assignment.local_user_id)?.role !== 'viewer')
        .map((assignment) => cashKey(assignment.local_project_id, assignment.local_user_id))
      applyCashToSummary(group.summary, group.cashRows, group.rows, assignedKeys, dailyCash, transactions, group.day)
    })
    return Array.from(map.values())
      .filter((group) => group.rows.length > 0)
      .sort((a, b) => b.day.localeCompare(a.day))
  }, [dailyCash, filtered, filteredDailyCash, projectId, projectUsers, transactions, userId, users])

  const balanceSnapshot = useMemo(() => buildBalanceSnapshot({
    allowedProjectIds,
    projectId,
    userId,
    asOfDate: browserDate,
    transactions,
    dailyCash,
    projectUsers,
    users,
    projects,
  }), [allowedProjectIds, browserDate, dailyCash, projectId, projectUsers, projects, transactions, userId, users])

  const projectName = (id: string) => projects.find((project) => project.local_project_id === id)?.project_name ?? id
  const userName = (id: string) => users.find((user) => user.local_user_id === id)?.name ?? id

  const submitLogin = (event: FormEvent) => {
    event.preventDefault()
    const user = users.find((item) => item.username === loginName.trim() && item.password === loginPassword && item.active === 1)
    if (!user) {
      setLoginError('\u7528\u6237\u540d\u6216\u5bc6\u7801\u4e0d\u6b63\u786e')
      return
    }
    setCurrentUser(user)
    setLoginError('')
    setProjectId('all')
    setUserId('all')
  }

  if (!currentUser) {
    return (
      <main className="login-page">
        <form className="login-card" onSubmit={submitLogin}>
          <p className="eyebrow">Gold Field Cashbox</p>
          <h1>{'\u4f1a\u8ba1\u660e\u7ec6\u767b\u5f55'}</h1>
          {error ? <div className="error">{T.readFailed}{error}</div> : null}
          {loginError ? <div className="error">{loginError}</div> : null}
          <label>
            {'\u7528\u6237\u540d'}
            <input value={loginName} onChange={(event) => setLoginName(event.target.value)} autoComplete="username" />
          </label>
          <label>
            {'\u5bc6\u7801'}
            <input type="password" value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} autoComplete="current-password" />
          </label>
          <button type="submit" className="button primary">{'\u767b\u5f55'}</button>
        </form>
      </main>
    )
  }

  return (
    <main className="page">
      <header className="topbar">
        <div>
          <p className="eyebrow">Gold Field Cashbox</p>
          <h1>{T.title}</h1>
          <p className="userline">{currentUser.name} / {currentUser.role === 'admin' ? '\u7ba1\u7406\u5458' : currentUser.role === 'viewer' ? '\u67e5\u770b\u5458' : '\u7ecf\u7406'}</p>
        </div>
        <div className="top-actions">
          <button type="button" className="button secondary" onClick={() => void load()}>
            {loading ? T.refreshing : T.refresh}
          </button>
          <button type="button" className="button primary" onClick={() => downloadCsv(filtered, projects, users, month)}>
            {T.exportCsv}
          </button>
          <button type="button" className="button secondary" onClick={() => setCurrentUser(null)}>
            {'\u9000\u51fa'}
          </button>
        </div>
      </header>

      {error ? <div className="error">{T.readFailed}{error}</div> : null}

      <BalanceSnapshotSection snapshot={balanceSnapshot} browserNow={browserNow} timezone={browserTimezoneText()} />

      <section className="filters">
        <label>
          {T.project}
          <select value={projectId} onChange={(event) => setProjectId(event.target.value)}>
            <option value="all">{T.allProjects}</option>
            {visibleProjects.map((project) => (
              <option key={project.local_project_id} value={project.local_project_id}>{project.project_name}</option>
            ))}
          </select>
        </label>
        <label>
          {T.person}
          <select value={userId} onChange={(event) => setUserId(event.target.value)}>
            <option value="all">{T.allPeople}</option>
            {visibleUsers.map((user) => (
              <option key={user.local_user_id} value={user.local_user_id}>{user.name}</option>
            ))}
          </select>
        </label>
        <label>
          {T.month}
          <input type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
        </label>
        <label className="search">
          {T.search}
          <span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={T.searchPlaceholder} />
          </span>
        </label>
      </section>

      <section className="summary-grid">
        <SummaryCard title={T.income} usd={incomingSummary.income.usd} lrd={incomingSummary.income.lrd} tone="good" />
        <SummaryCard title={T.transferIncome} usd={incomingSummary.transfer.usd} lrd={incomingSummary.transfer.lrd} tone="good" />
        <SummaryCard title={T.expense} usd={outgoingSummary.expense.usd} lrd={outgoingSummary.expense.lrd} tone="bad" />
        <SummaryCard title={T.transferOnly} usd={outgoingSummary.transfer.usd} lrd={outgoingSummary.transfer.lrd} tone="bad" />
        <SummaryCard title={T.exchangeIn} usd={summary.exchangeInUsd} lrd={summary.exchangeInLrd} />
        <SummaryCard title={T.exchangeOut} usd={summary.exchangeOutUsd} lrd={summary.exchangeOutLrd} />
      </section>

      <CategoryExpenseTotals totals={categoryExpenseTotals} />

      <StatsCharts daily={dailyChart} categories={categoryChart} areaExpenses={areaExpenseChart} types={typeChart} />

      <section className="days-shell">
        <div className="table-title">
          <strong>{T.dailyOverview}</strong>
          <span>{dayGroups.length} {T.days} / {filtered.length} {T.records}</span>
        </div>
        {dayGroups.map((group) => {
          const open = openDays[group.day] ?? false
          const actualText = `USD ${money(group.summary.balanceUsd)} / LRD ${money(group.summary.balanceLrd)}`
          return (
            <section className="day-group" key={group.day}>
              <button type="button" className="day-header" onClick={() => setOpenDays((current) => ({ ...current, [group.day]: !open }))}>
                <div className="day-main">
                  <span className="chevron">{open ? '-' : '+'}</span>
                  <strong>{group.day}</strong>
                  <span>{group.rows.length} {T.recordsShort}</span>
                </div>
                <div className="day-summary">
                  <span>{T.initial} USD {money(group.summary.initialUsd)} / LRD {money(group.summary.initialLrd)}</span>
                  <span className="good">{T.income} USD {money(group.summary.inUsd)} / LRD {money(group.summary.inLrd)}</span>
                  <span className="bad">{T.expenseTransfer} USD {money(group.summary.outUsd)} / LRD {money(group.summary.outLrd)}</span>
                  <span>{T.expected} USD {money(group.summary.expectedUsd)} / LRD {money(group.summary.expectedLrd)}</span>
                  <span>{T.actualBalance} {actualText}</span>
                </div>
              </button>
              {open ? (
                <div className="day-detail">
                  <div className="table-wrap day-table">
                    <table>
                      <thead>
                        <tr>
                          <th>{T.time}</th>
                          <th>{T.amount}</th>
                          <th>{T.category}</th>
                          <th>{T.area}</th>
                          <th>{T.change}</th>
                          <th>{T.note}</th>
                          <th>{T.photo}</th>
                          <th>{T.project}</th>
                          <th>{T.creator}</th>
                          <th>{T.type}</th>
                          <th>{T.sync}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.rows.map((item) => (
                          <tr key={item.local_transaction_id}>
                            <td>{formatTime(item.created_at_local || item.date)}</td>
                            <td className={item.type === 'cash_in' ? 'amount good' : item.type === 'exchange' ? 'amount exchange' : 'amount bad'}>{amountText(item)}</td>
                            <td>{item.category}</td>
                            <td>{item.area ?? ''}</td>
                            <td>{Number(item.change_usd || item.change_lrd) ? `USD ${money(item.change_usd)} / LRD ${money(item.change_lrd)}` : ''}</td>
                            <td className="note">{item.note ?? ''}</td>
                            <td>
                              {item.photo_uri ? (
                                <button
                                  type="button"
                                  className="photo-thumb"
                                  onClick={() => {
                                    const url = photoUrls[item.local_transaction_id]
                                    if (url) void resolvePhotoUrl(item.photo_uri, 'preview').then((previewUrl) => setPhotoPreview({ item, previewUrl: previewUrl || url }))
                                  }}
                                  title={T.viewPhoto}
                                >
                                  {photoUrls[item.local_transaction_id] ? (
                                    <img src={photoUrls[item.local_transaction_id]} alt={T.photo} />
                                  ) : (
                                    <span>{T.loadingPhoto}</span>
                                  )}
                                </button>
                              ) : null}
                            </td>
                            <td>{projectName(item.local_project_id)}</td>
                            <td>{userName(item.created_by)}</td>
                            <td><span className={`pill ${item.type}`}>{typeLabel(item.type)}</span></td>
                            <td>{item.sync_status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </section>
          )
        })}
        {dayGroups.length === 0 ? <div className="empty">{T.noData}</div> : null}
      </section>

      {photoPreview ? (
        <div className="photo-modal" role="dialog" aria-modal="true" onClick={() => setPhotoPreview(null)}>
          <div className="photo-modal-panel" onClick={(event) => event.stopPropagation()}>
            <div className="photo-modal-header">
              <div>
                <strong>{T.viewPhoto}</strong>
                <span>{formatDateTime(photoPreview.item.created_at_local || photoPreview.item.date)} / {typeLabel(photoPreview.item.type)} / {amountText(photoPreview.item)}</span>
              </div>
              <button type="button" className="button secondary" onClick={() => setPhotoPreview(null)}>{T.close}</button>
            </div>
            <img className="photo-large" src={photoPreview.previewUrl} alt={T.photo} />
            <div className="photo-modal-actions">
              <button type="button" className="button primary" onClick={() => void downloadPhoto(photoPreview)}>{T.downloadPhoto}</button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  )
}

function SummaryCard({
  title,
  usd,
  lrd,
  tone,
  muted,
}: {
  title: string
  usd: number
  lrd: number
  tone?: 'good' | 'bad'
  muted?: boolean
}) {
  return (
    <div className="summary-card">
      <p>{title}</p>
      {muted ? (
        <strong className="muted">{T.notEntered}</strong>
      ) : (
        <>
          <strong className={tone ?? ''}>USD {money(usd)}</strong>
          <strong className={tone ?? ''}>LRD {money(lrd)}</strong>
        </>
      )}
    </div>
  )
}

function CategoryExpenseTotals({ totals }: { totals: CategoryExpenseTotal[] }) {
  return (
    <section className="category-expense-section">
      <div className="category-expense-heading">
        <strong>{T.categoryExpenseTotals}</strong>
        <span>{T.currentFilter} / {totals.reduce((total, item) => total + item.count, 0)} {T.records}</span>
      </div>
      {totals.length ? (
        <div className="category-expense-grid">
          {totals.map((item) => (
            <article className="category-expense-card" key={item.category}>
              <div>
                <strong>{item.category}</strong>
                <span>{item.count} {T.recordsShort}</span>
              </div>
              <p>USD {money(item.usd)}</p>
              <p>LRD {money(item.lrd)}</p>
            </article>
          ))}
        </div>
      ) : <div className="empty mini">{T.noData}</div>}
    </section>
  )
}

function BalanceSnapshotSection({ snapshot, browserNow, timezone }: { snapshot: BalanceSnapshot | null; browserNow: string; timezone: string }) {
  if (!snapshot) {
    return (
      <section className="balance-section">
        <div className="balance-heading">
          <div>
            <p className="section-kicker">{T.latestBalance}</p>
            <h2>{T.noBalanceData}</h2>
            <p className="section-note">{T.browserTime}: {browserNow} / {T.timezone}: {timezone}</p>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="balance-section">
      <div className="balance-heading">
        <div>
          <p className="section-kicker">{T.latestBalance}</p>
          <h2>{T.browserTime}: {browserNow}</h2>
          <p className="section-note">{T.timezone}: {timezone} / {T.dataDate}: {snapshot.date}</p>
          <p className="section-note">{T.liveBalanceHint}</p>
        </div>
        <span>{T.actualEnteredCount} {snapshot.actualCount}/{snapshot.peopleCount}</span>
      </div>
      <div className="balance-totals">
        <SummaryCard title={T.calculatedBalance} usd={snapshot.expectedUsd} lrd={snapshot.expectedLrd} />
        <SummaryCard title={T.realBalance} usd={snapshot.balanceUsd} lrd={snapshot.balanceLrd} tone={snapshot.actualCount ? 'good' : undefined} />
      </div>
      <div className="manager-balance-panel">
        <div className="manager-balance-title">
          <strong>{T.managerBalances}</strong>
          <span>{snapshot.managers.length} {T.person}</span>
        </div>
        <div className="manager-balance-grid">
          {snapshot.managers.map((item) => (
            <div className="manager-balance-card" key={item.key}>
              <div>
                <strong>{item.managerName}</strong>
                <span>{item.projectName}</span>
              </div>
              <dl>
                <div>
                  <dt>{T.calculatedBalance}</dt>
                  <dd>USD {money(item.expectedUsd)}</dd>
                  <dd>LRD {money(item.expectedLrd)}</dd>
                </div>
                <div>
                  <dt>{item.hasActual ? T.realBalance : T.actualNotEntered}</dt>
                  <dd className={item.hasActual ? 'good' : ''}>USD {money(item.balanceUsd)}</dd>
                  <dd className={item.hasActual ? 'good' : ''}>LRD {money(item.balanceLrd)}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function StatsCharts({
  daily,
  categories,
  areaExpenses,
  types,
}: {
  daily: DailyChartRow[]
  categories: CategoryChartRow[]
  areaExpenses: AreaExpenseRow[]
  types: TypeChartRow[]
}) {
  const maxUsd = Math.max(1, ...daily.map((item) => Math.max(item.inUsd, item.outUsd)))
  const maxLrd = Math.max(1, ...daily.map((item) => Math.max(item.inLrd, item.outLrd)))
  const maxChartValue = Math.max(maxUsd, maxLrd)
  const logHeight = (value: number) => {
    if (value <= 0) return '0%'
    return `${Math.max(4, (Math.log10(value + 1) / Math.log10(maxChartValue + 1)) * 100)}%`
  }
  const axisLabels = [maxChartValue, Math.sqrt(maxChartValue), 0]
  const maxExpenseAmount = Math.max(
    1,
    ...categories.map((item) => Math.max(item.usd, item.lrd)),
    ...areaExpenses.map((item) => Math.max(item.usd, item.lrd)),
  )
  const totalTypeCount = Math.max(1, types.reduce((total, item) => total + item.count, 0))
  const colors: Record<TransactionType, string> = {
    cash_in: '#047857',
    expense: '#b91c1c',
    exchange: '#1d4ed8',
    transfer: '#7c5c16',
  }
  const pieStops = types.reduce<{ cursor: number; stops: string[] }>((state, item) => {
    const start = state.cursor
    const end = start + (item.count / totalTypeCount) * 100
    return {
      cursor: end,
      stops: [...state.stops, `${colors[item.type]} ${start}% ${end}%`],
    }
  }, { cursor: 0, stops: [] }).stops.join(', ')

  return (
    <section className="stats-grid">
      <div className="chart-card wide">
        <div className="chart-title">
          <strong>{'\u6bcf\u65e5\u6536\u652f\u8d8b\u52bf'}</strong>
          <span>{'\u6309\u5f53\u524d\u7b5b\u9009 / Log'}</span>
        </div>
        <div className="histogram-frame">
          <div className="histogram-axis" aria-hidden="true">
            {axisLabels.map((value) => (
              <span key={value}>{value >= 1000 ? `${money(value / 1000)}k` : money(value)}</span>
            ))}
          </div>
          <div className="histogram">
            {daily.length ? daily.map((item) => (
              <div className="day-bars" key={item.day}>
                <div className="bar-pair">
                  <span className="bar good-bg" style={{ height: logHeight(item.inUsd) }} />
                  <span className="bar bad-bg" style={{ height: logHeight(item.outUsd) }} />
                </div>
                <div className="bar-pair lrd-bars">
                  <span className="bar good-bg" style={{ height: logHeight(item.inLrd) }} />
                  <span className="bar bad-bg" style={{ height: logHeight(item.outLrd) }} />
                </div>
                <span className="day-label">{item.day.slice(5)}</span>
                <div className="histogram-tooltip">
                  <strong>{item.day}</strong>
                  <span>{item.count} {T.recordsShort}</span>
                  <span>USD {T.income} {money(item.inUsd)}</span>
                  <span>USD {T.expenseTransfer} {money(item.outUsd)}</span>
                  <span>LRD {T.income} {money(item.inLrd)}</span>
                  <span>LRD {T.expenseTransfer} {money(item.outLrd)}</span>
                </div>
              </div>
            )) : <div className="empty mini">{T.noData}</div>}
          </div>
        </div>
        <div className="legend">
          <span><i className="legend-dot good-bg" />USD/LRD {T.income}</span>
          <span><i className="legend-dot bad-bg" />USD/LRD {T.expenseTransfer}</span>
        </div>
      </div>

      <div className="chart-card compact">
        <div className="chart-title">
          <strong>{T.expenseCompare}</strong>
          <span>{T.areaCompare}</span>
        </div>
        <div className="area-compare-list">
          {areaExpenses.length ? areaExpenses.map((item) => (
            <AmountCompareRow key={item.area} label={item.area} usd={item.usd} lrd={item.lrd} max={maxExpenseAmount} count={item.count} />
          )) : <div className="empty mini">{T.noData}</div>}
        </div>
      </div>

      <div className="chart-card compact">
        <div className="chart-title">
          <strong>{T.categoryCompare}</strong>
          <span>{'\u6309\u91d1\u989d'}</span>
        </div>
        <div className="category-bars">
          {categories.length ? categories.map((item) => (
            <AmountCompareRow key={item.category} label={item.category} usd={item.usd} lrd={item.lrd} max={maxExpenseAmount} count={item.count} />
          )) : <div className="empty mini">{T.noData}</div>}
        </div>
      </div>

      <div className="chart-card">
        <div className="chart-title">
          <strong>{'\u7c7b\u578b\u5360\u6bd4'}</strong>
          <span>{filteredTypeCount(types)} {T.records}</span>
        </div>
        <div className="pie-wrap">
          <div className="pie" style={{ background: pieStops ? `conic-gradient(${pieStops})` : '#e5e7eb' }} />
          <div className="pie-legend">
            {types.length ? types.map((item) => (
              <span key={item.type}><i className="legend-dot" style={{ background: colors[item.type] }} />{typeLabel(item.type)} {Math.round((item.count / totalTypeCount) * 100)}%</span>
            )) : <span>{T.noData}</span>}
          </div>
        </div>
      </div>
    </section>
  )
}

function filteredTypeCount(types: TypeChartRow[]) {
  return types.reduce((total, item) => total + item.count, 0)
}

function AmountCompareRow({ label, usd, lrd, max, count }: { label: string; usd: number; lrd: number; max: number; count: number }) {
  return (
    <div className="amount-compare-row">
      <div className="category-head">
        <strong>{label}</strong>
        <span>{count} {T.recordsShort}</span>
      </div>
      <div className="amount-bars">
        <span className="usd-track"><i style={{ width: `${Math.max(3, (usd / max) * 100)}%` }} /></span>
        <span className="lrd-track"><i style={{ width: `${Math.max(3, (lrd / max) * 100)}%` }} /></span>
      </div>
      <small>USD {money(usd)} / LRD {money(lrd)}</small>
    </div>
  )
}

export default App
