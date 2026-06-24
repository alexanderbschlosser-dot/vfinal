import products from "../data/products.json";
import LabelStation from "../components/LabelStation";

export default function Home() {
  return <LabelStation seedProducts={products} />;
}
