import Layout from "@/components/layout";
import ShippingMasterCrud from "@/components/shipping/ShippingMasterCrud";

export default function ChargeUomMasterPage() {
  return <Layout title="Master Data" subTitle="Charge UOM"><ShippingMasterCrud title="Charge UOM" endpoint="/charge-uoms" /></Layout>;
}
