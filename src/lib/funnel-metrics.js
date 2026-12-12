// `landingPeople` and `checkoutPeople` are unique people, not page views.
// Money inputs are in minor units. Keep full precision until the panel formats the result.
export function funnelMetrics({ landingPeople, checkoutPeople, purchases, revenue, spend, singleCurrency }) {
  const divide = (value, by) => value != null && by > 0 ? value / by : null;
  const incomePerPerson = divide(revenue, landingPeople);
  const costPerPerson = divide(spend, landingPeople);
  const ticket = singleCurrency ? divide(revenue, purchases) : null;
  return {
    incomePerPerson, costPerPerson, ticket,
    checkoutRate: divide(checkoutPeople, landingPeople),
    purchaseRate: divide(purchases, checkoutPeople),
    conversion: divide(purchases, landingPeople),
    checkoutCost: divide(spend, checkoutPeople),
    cpa: divide(spend, purchases),
    roas: divide(revenue, spend),
    targetConversion: divide(costPerPerson, ticket),
    requiredSales: spend != null && ticket > 0 ? Math.ceil(spend * purchases / revenue) : null,
    maxPersonCost: singleCurrency && purchases > 0 ? incomePerPerson : null,
  };
}
