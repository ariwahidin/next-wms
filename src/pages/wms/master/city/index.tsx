import Layout from "@/components/layout";
import ShippingMasterCrud from "@/components/shipping/ShippingMasterCrud";

export default function CityMasterPage() {
  return <Layout title="Master Data" subTitle="City"><ShippingMasterCrud title="City" endpoint="/cities" city /></Layout>;
}
