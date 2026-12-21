import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import BreadcrumbSchema from "@/components/BreadcrumbSchema";
import { canonicalProductId, procurementCategories } from "@/data/procurementCategories";
import { products } from "@/data/products";

type Category = typeof procurementCategories[number];
const site = "https://ritzyard.com";

export default function ProcurementCategory({ category }: { category: Category }) {
  const path = `/products/${category.slug}`;
  const materials = products.filter((product) =>
    product.category === category.category && canonicalProductId(product.id) === product.id,
  );

  return (
    <>
      <SEOHead title={category.title} description={category.description} canonicalUrl={`${site}${path}`} />
      <BreadcrumbSchema items={[
        {name: "Home", url: `${site}/`}, {name: "Products", url: `${site}/products`},
        {name: category.label, url: `${site}${path}`},
      ]} />
      <Navbar />
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-28 sm:px-8">
        <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted-foreground">
          <Link to="/" className="underline">Home</Link> / <Link to="/products" className="underline">Products</Link> / {category.label}
        </nav>
        <h1 className="max-w-4xl text-4xl font-bold sm:text-5xl">{category.heading}</h1>
        <p className="my-5 max-w-3xl text-lg text-muted-foreground">{category.description}</p>
        <Link to={`/inquiry?category=${category.slug}`} className="inline-flex min-h-11 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground">Request a material quote</Link>
        <section className="my-10 rounded-2xl border bg-card p-6">
          <h2 className="mb-3 text-2xl font-semibold">What to include in your request</h2>
          <ul className="list-disc space-y-2 pl-5">{category.details.map((detail) => <li key={detail}>{detail}</li>)}</ul>
        </section>
        <section>
          <h2 className="mb-4 text-2xl font-semibold">{category.label} catalog</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {materials.map((product) => <li key={product.id}>
              <Link className="flex min-h-14 items-center rounded-lg border bg-card px-4 font-medium hover:underline" to={`/product/${product.id}`}>{product.name}</Link>
            </li>)}
          </ul>
        </section>
        <p className="mt-10 text-sm text-muted-foreground">Sell these materials? See <a className="underline" href="https://ritzyardseller.com/">supplier onboarding at RitzYard</a>.</p>
      </main>
      <Footer />
    </>
  );
}
