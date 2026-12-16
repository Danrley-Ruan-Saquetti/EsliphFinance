export const AccountGroupType = {
  Default: 'default',
  CreditCard: 'credit_card',
} as const

export type AccountGroupType = (typeof AccountGroupType)[keyof typeof AccountGroupType]
