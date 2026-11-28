// Money inputs are in minor units. Keep full precision until the panel formats the result.
export function funnelMetrics({ landingViews, checkoutViews, purchases, revenue, spend, singleCurrency }) {
  const divide = (value, by) => value != null && by > 0 ? value / by : null;
  const incomePerVisit = divide(revenue, landingViews);
  const costPerVisit = divide(spend, landingViews);
  const ticket = singleCurrency ? divide(revenue, purchases) : null;
  return {
    incomePerVisit, costPerVisit, ticket,
    checkoutRate: divide(checkoutViews, landingViews),
    purchaseRate: divide(purchases, checkoutViews),
    conversion: divide(purchases, landingViews),
    checkoutCost: divide(spend, checkoutViews),
    cpa: divide(spend, purchases),
    roas: divide(revenue, spend),
    targetConversion: divide(costPerVisit, ticket),
    requiredSales: spend != null && ticket > 0 ? Math.ceil(spend * purchases / revenue) : null,
    maxVisitCost: singleCurrency && purchases > 0 ? incomePerVisit : null,
  };
}
