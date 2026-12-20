export const plans = {
  free: {
    code: 'free', name: '免费版', dailyQuota: 2, periodMonths: 0, amountFen: 0,
    description: '适合初次体验与偶尔修改', features: ['四项创作工具通用', '每天 2 次免费额度', '完整保存个人历史记录'],
  },
  monthly: {
    code: 'monthly', name: '月度会员', dailyQuota: 30, periodMonths: 1, amountFen: 2500,
    description: '为稳定连载留出充足余量', features: ['每天 30 次工具额度', '四项创作工具通用', '完整保存个人历史记录', '会员到期前可持续使用'],
  },
  quarterly: {
    code: 'quarterly', name: '季度会员', dailyQuota: 50, periodMonths: 3, amountFen: 6800,
    description: '适合高频修改的长篇创作者', features: ['每天 50 次工具额度', '四项创作工具通用', '完整保存个人历史记录', '90 天创作周期'],
  },
};

export function publicPlan(plan) {
  return { ...plan, features: [...plan.features] };
}
