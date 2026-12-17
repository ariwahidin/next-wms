import Layout from "@/components/layout";
import ShippingMasterCrud from "@/components/shipping/ShippingMasterCrud";

export default function ServiceModaMasterPage() {
  return <Layout title="Master Data" subTitle="Service Moda"><ShippingMasterCrud title="Service Moda" endpoint="/service-moda" /></Layout>;
}
