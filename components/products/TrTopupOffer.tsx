import { getProducts } from '@/lib/api';
import { cheapestTrPlan, trCards } from '@/lib/tr-topup-plan';
import { TrTopupBundle } from './TrTopupBundle';

export async function TrTopupOffer({ priceTry }: { priceTry: number | null }) {
  const products = await getProducts({ product_type: 'topup', limit: 100 }).catch(() => []);
  const plan = cheapestTrPlan(trCards(products), priceTry);
  return <TrTopupBundle priceTry={priceTry} plan={plan} />;
}
