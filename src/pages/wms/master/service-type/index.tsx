import Layout from "@/components/layout";
import ShippingMasterCrud from "@/components/shipping/ShippingMasterCrud";

export default function ServiceTypeMasterPage() {
  return <Layout title="Master" subTitle="Service Type"><ShippingMasterCrud title="Service Type" endpoint="/service-types" /></Layout>;
}
