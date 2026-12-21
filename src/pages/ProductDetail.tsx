import { useState, useRef, useEffect } from "react";
import { useParams, Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { canonicalProductId, procurementCategories } from "@/data/procurementCategories";
import { requestUnits, submitRFQ, validRequestQuantity } from "@/lib/api";
import { isPrerender, recordAcceptedLead } from "@/lib/leadEvents";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  ShoppingCart,
  Sparkles,
  Check,
  Package,
  Award,
  Truck,
  Eye,
  Send,
  Users,
  ShieldCheck,
} from "lucide-react";
import { products, categories } from "@/data/products";
import { toast } from "sonner";
import ScrollToTop from "@/components/ScrollToTop";
import AIBadge from "@/components/AIBadge";
import FloatingActionButtons from "@/components/FloatingActionButtons";
import SEOHead from "@/components/SEOHead";
import BreadcrumbSchema from "@/components/BreadcrumbSchema";
import ProductSchema from "@/components/ProductSchema";

// API URL for supplier data
const getApiUrl = () => {
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
    return 'https://backendmatrix-ritzyard.onrender.com/api';
  }
  return 'http://localhost:5000/api';
};
const API_URL = getApiUrl();

const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { search, hash } = useLocation();
  const canonicalId = canonicalProductId(id || "");
  const product = products.find((p) => p.id === canonicalId);
  const procurementCategory = procurementCategories.find((item) => item.category === product?.category);

  const [selectedBrand, setSelectedBrand] = useState("");
  const [selectedGrade, setSelectedGrade] = useState("");
  const [quantityInput, setQuantity] = useState('1');
  const [unit, setUnit] = useState('MT');
  const quantity = Number(quantityInput);
  const validQuantity = validRequestQuantity(quantity);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [showRFQModal, setShowRFQModal] = useState(false);
  const [quickSubmitting, setQuickSubmitting] = useState(false);
  const [rfqData, setRfqData] = useState({
    name: "",
    email: "",
    phone: "",
    company: "",
    location: "",
  });
  const rfqSectionRef = useRef<HTMLDivElement>(null);

  // Supplier count badge only
  const [supplierCount, setSupplierCount] = useState(0);

  useEffect(() => {
    if (!isPrerender && product?.category) {
      const params = new URLSearchParams();
      if (product.name) params.set('productName', product.name);
      fetch(`${API_URL}/products/suppliers/${encodeURIComponent(product.category)}?${params.toString()}`)
        .then(res => res.json())
        .then(data => { if (data.success) setSupplierCount(data.count || 0); })
        .catch(() => setSupplierCount(0));
    }
  }, [product?.category, product?.name]);

  const scrollToRFQ = () => {
    rfqSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  if (id && canonicalId !== id) return <Navigate replace to={{ pathname: `/product/${canonicalId}`, search, hash }} />;

  if (!product) {
    return (
      <div className="min-h-screen glass-bg flex items-center justify-center">
        <SEOHead title="Product not found | RitzYard" noindex />
        <div className="text-center px-4">
          <h2 className="text-xl sm:text-2xl font-bold mb-4">
            Product not found
          </h2>
          <Link to="/products">
            <Button className="text-sm sm:text-base">Back to Products</Button>
          </Link>
        </div>
      </div>
    );
  }

  const productImages = [product.image, product.image, product.image, product.image];

  // Get default specifications based on category
  const getDefaultSpecifications = (category: string) => {
    switch (category) {
      case "mild-steel":
        return {
          brand: ["JSW Steel", "Tata Steel", "SAIL", "Jindal Steel", "Essar Steel"],
          grades: ["Grade A", "Grade B", "IS 2062", "ASTM A36", "S235JR"],
          materialStandard: "IS 2062 / ASTM A36",
          packaging: "Bundle / Crate",
          testingCertificate: "Mill Test Available",
          delivery: "Pan India",
          quality: "ISO Certified",
          availability: "In Stock"
        };
      case "stainless-steel":
        return {
          brand: ["Jindal Stainless", "Outokumpu", "Acerinox", "Posco", "VDM Metals"],
          grades: ["SS 304", "SS 304L", "SS 316", "SS 316L", "SS 321"],
          materialStandard: "ASTM A240 / EN 10088",
          packaging: "Wooden Crate / Pallet",
          testingCertificate: "Mill Test Certificate + PMI Report",
          delivery: "Worldwide Shipping",
          quality: "NACE Certified",
          availability: "In Stock"
        };
      case "construction":
        return {
          brand: ["UltraTech", "ACC", "Ambuja", "Shree Cement", "JK Cement"],
          grades: ["Grade 1", "Grade 2", "Premium Grade", "Standard Grade"],
          materialStandard: "IS Standards Compliant",
          packaging: "Bags / Bulk",
          testingCertificate: "BIS Certification",
          delivery: "Pan India",
          quality: "BIS Certified",
          availability: "In Stock"
        };
      case "electrical":
        return {
          brand: ["Havells", "Polycab", "Finolex", "KEI", "Legrand"],
          grades: ["Standard Grade", "Premium Grade", "Industrial Grade", "Commercial Grade"],
          materialStandard: "IS Standards / IEC Standards",
          packaging: "Box / Coil",
          testingCertificate: "ISI Mark & CE Certification",
          delivery: "Pan India",
          quality: "ISI Certified",
          availability: "In Stock"
        };
      default:
        return {
          brand: ["Premium Brand", "Standard Brand", "Economy Brand"],
          grades: ["Grade A", "Grade B", "Standard Grade"],
          materialStandard: "Industry Standards",
          packaging: "Standard Packaging",
          testingCertificate: "Quality Certificate",
          delivery: "Pan India",
          quality: "Quality Certified",
          availability: "In Stock"
        };
    }
  };

  const defaultSpecs = getDefaultSpecifications(product.category);
  const brands = product.specifications?.brand || defaultSpecs.brand;
  const grades = product.specifications?.grades || defaultSpecs.grades;

  const relatedProducts = products
    .filter((p) => p.category === product.category && p.id !== product.id && canonicalProductId(p.id) === p.id)
    .slice(0, 4);

  const quantityFields = (prefix: string) => (
    <div className="grid grid-cols-2 gap-3">
      <div>
        <Label htmlFor={`${prefix}-quantity`}>Quantity *</Label>
        <Input id={`${prefix}-quantity`} type="number" min="0.000001" max="1000000000" step="0.000001"
          value={quantityInput} onChange={(e) => setQuantity(e.target.value)} className="mt-2 glass-morphism" />
      </div>
      <div>
        <Label htmlFor={`${prefix}-unit`}>Unit *</Label>
        <Select value={unit} onValueChange={setUnit}>
          <SelectTrigger id={`${prefix}-unit`} className="mt-2 glass-morphism"><SelectValue /></SelectTrigger>
          <SelectContent>{requestUnits.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent>
        </Select>
      </div>
    </div>
  );

  const handleQuickRFQ = async () => {
    if (quickSubmitting) return;
    if (!validQuantity) {
      toast.error('Enter a positive quantity with up to six decimal places.');
      return;
    }
    if (!rfqData.name || !rfqData.email || !rfqData.phone || !rfqData.location.trim()) {
      toast.error("Please fill all required fields");
      return;
    }

    setQuickSubmitting(true);
    try {
      const response = await submitRFQ({
        customerName: rfqData.name,
        email: rfqData.email,
        phone: rfqData.phone,
        company: rfqData.company,
        items: [{
          productId: product.id,
          productName: product.name,
          category: product.category,
          brand: selectedBrand || "Any",
          grade: selectedGrade || "Standard",
          quantity,
          unit,
        }],
        totalItems: 1,
        location: rfqData.location.trim(),
      });

      if (response.success) {
        recordAcceptedLead('buyer_rfq_accepted');
        toast.success("✅ RFQ submitted! You'll receive updates via WhatsApp");
        setShowRFQModal(false);
        setRfqData({ name: "", email: "", phone: "", company: "", location: "" });
      } else {
        toast.error(response.message || "Failed to submit RFQ");
      }
    } catch (error) {
      console.error("RFQ submission error:", error);
      toast.error("Error submitting RFQ");
    } finally {
      setQuickSubmitting(false);
    }
  };

  const handleSubmit = () => {
    if (!selectedBrand || !selectedGrade || !validQuantity) {
      toast.error("Please fill all required fields");
      return;
    }

    const cartItem = {
      productId: product.id,
      productName: product.name,
      category: categories.find((c) => c.value === product.category)?.label || product.category,
      brand: selectedBrand,
      grade: selectedGrade,
      quantity,
      unit,
      image: product.image,
    };

    const existingCart = sessionStorage.getItem("rfq_cart");
    const cart = existingCart ? JSON.parse(existingCart) : [];
    cart.push(cartItem);
    sessionStorage.setItem("rfq_cart", JSON.stringify(cart));

    window.dispatchEvent(new Event("cartUpdated"));
    toast.success("Product added to cart!");
    setTimeout(() => navigate("/rfq"), 500);
  };

  return (
    <>
      <SEOHead
        title={`${product.name} | Request a Project Quote | RitzYard`}
        description={`${product.description} Request a project quote through RitzYard.`}
        canonicalUrl={`https://ritzyard.com/product/${product.id}`}
      />
      <BreadcrumbSchema 
        items={[
          { name: "Home", url: "https://ritzyard.com/" },
          { name: "Products", url: "https://ritzyard.com/products" },
          ...(procurementCategory ? [{ name: procurementCategory.label, url: `https://ritzyard.com/products/${procurementCategory.slug}` }] : []),
          { name: product.name, url: `https://ritzyard.com/product/${product.id}` }
        ]}
      />
      <ProductSchema
        url={`https://ritzyard.com/product/${product.id}`}
        name={product.name}
        description={product.description}
        image={product.image && new URL(product.image, "https://ritzyard.com/").href}
        category={product.category}
        sku={product.id}
      />
    <div className="min-h-screen">
      <Navbar />

      {/* Background Animation */}
      <div className="absolute inset-0 overflow-hidden -z-10">
        <div className="absolute top-20 left-10 w-24 h-24 sm:w-48 sm:h-48 bg-primary/10 rounded-full blur-[30px] animate-pulse" />
        <div className="absolute bottom-20 right-10 w-28 h-28 sm:w-56 sm:h-56 bg-secondary/10 rounded-full blur-[60px] animate-pulse delay-1000" />
      </div>

      <div className="section-padding relative z-10">
        <div className="container mx-auto px-4 mt-8 sm:mt-10">
          {/* Breadcrumb */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
            <Link to="/products" className="w-fit">
              <Button
                size="sm"
                className="bg-gradient-to-br from-primary to-secondary text-primary-foreground"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Products
              </Button>
            </Link>
            <div className="text-xs sm:text-sm text-muted-foreground flex flex-wrap items-center gap-2">
              <Link to="/" className="hover:text-primary">
                Home
              </Link>
              <span>/</span>
              <Link to="/products" className="hover:text-primary">
                Products
              </Link>
              <span>/</span>
              <span className="text-foreground">{product.name}</span>
            </div>
          </div>

          {/* Grid Layout */}
        <div className="grid lg:grid-cols-2 gap-6 sm:gap-8 mb-16">
  {/* Left Column */}
  <div className="space-y-6">
    {/* Product Image */}
    <div className="glass-card overflow-hidden rounded-xl">
      <div className="relative h-[400px] sm:h-[300px] w-full">
        <img
          src={productImages[selectedImageIndex]}
          alt={product.name}
          className="w-full h-full object-cover"
        />
        <AIBadge className="absolute top-4 right-4" text="AI Quality Verified" />
      </div>
    </div>

    {/* Product Info */}
    <div className="glass-card p-5 sm:p-6 rounded-xl">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between mb-4 gap-3">
        <div>
          <h6 className="text-2xl font-bold mb-2">{product.name}</h6>
          <div className="flex flex-wrap gap-2 items-center">
            <Badge className="bg-primary/10 text-primary">
              {categories.find((c) => c.value === product.category)?.label}
            </Badge>
            {supplierCount > 0 && (
              <Badge className="bg-green-500/10 text-green-600 border border-green-500/20 animate-pulse">
                <ShieldCheck className="w-3 h-3 mr-1" />
                {supplierCount} Verified Supplier{supplierCount > 1 ? 's' : ''}
              </Badge>
            )}
          </div>
        </div>
        <AIBadge text="AI Recommended" />
      </div>
      <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
        {product.description}
      </p>
      
    </div>

    {/* Applications */}
    {/* <div className="glass-card p-5 sm:p-6 rounded-xl">
      <h3 className="text-lg sm:text-xl font-bold mb-4">Applications</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {product.applications.map((app, idx) => (
          <div
            key={idx}
            className="flex items-start gap-2 p-3 rounded-lg bg-primary/5 border border-primary/10 text-sm"
          >
            <Check className="w-5 h-5 text-primary mt-0.5" />
            {app}
          </div>
        ))}
      </div>
    </div> */}

    {/* Features */}
    <div className="glass-card p-5 sm:p-6 rounded-xl">
      <h3 className="text-lg sm:text-xl font-bold mb-4">Features</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {product.features.map((feature, idx) => (
          <div
            key={idx}
            className="flex items-start gap-2 p-3 rounded-lg bg-accent/50 border border-border/50 text-sm"
          >
            <Sparkles className="w-5 h-5 text-primary mt-0.5" />
            {feature}
          </div>
        ))}
      </div>
    </div>
  </div>

  {/* Right Column */}
  <div className="flex flex-col gap-6">
    {/* Product Specifications */}
    <div className="glass-card p-5 sm:p-6 rounded-xl">
      <h3 className="text-lg sm:text-xl font-bold mb-4 flex items-center gap-2">
        <Package className="w-5 h-5 text-primary" />
        Product Specifications
      </h3>
      <div className="space-y-3 text-sm sm:text-base">
        <div className="flex justify-between py-2 border-b border-border/50">
          <span className="text-muted-foreground">Category</span>
          <Badge className="bg-primary/10 text-primary">
            {procurementCategory ? <Link className="underline" to={`/products/${procurementCategory.slug}`}>{procurementCategory.label}</Link> : product.category}
          </Badge>
        </div>
        <div className="flex justify-between py-2 border-b border-border/50">
          <span className="text-muted-foreground">Availability</span>
          <span className="text-primary font-medium flex items-center gap-1">
            <Check className="w-4 h-4" /> Confirm with your quote
          </span>
        </div>
        <div className="flex justify-between py-2 border-b border-border/50">
          <span className="text-muted-foreground">Quality</span>
          <span className="font-medium flex items-center gap-1">
            <Award className="w-4 h-4 text-primary" /> Request supporting documentation
          </span>
        </div>
        <div className="flex justify-between py-2 border-b border-border/50">
          <span className="text-muted-foreground">Delivery</span>
          <span className="font-medium flex items-center gap-1">
            <Truck className="w-4 h-4 text-primary" /> Confirm for your delivery location
          </span>
        </div>
        <div className="flex justify-between py-2 border-b border-border/50">
          <span className="text-muted-foreground">Material Standard</span>
          <span className="font-medium">
            {product.specifications?.materialStandard || 'Specify in your request'}
          </span>
        </div>
        <div className="flex justify-between py-2 border-b border-border/50">
          <span className="text-muted-foreground">Packaging</span>
          <span className="font-medium">
            Confirm with supplier
          </span>
        </div>
       
      </div>
    </div>

    {/* Request Quote */}
    <div ref={rfqSectionRef} className="glass-card p-5 sm:p-6 rounded-xl">
      <h3 className="text-lg sm:text-xl font-bold mb-6 flex items-center gap-2">
        <ShoppingCart className="w-5 h-5 text-primary" />
        Request Quote
      </h3>
      <div className="space-y-4 text-sm sm:text-base">
        <div>
          <Label htmlFor="brand">Select Brand *</Label>
          <Select value={selectedBrand} onValueChange={setSelectedBrand}>
            <SelectTrigger id="brand" className="mt-2 glass-morphism">
              <SelectValue placeholder="Choose a preferred brand" />
            </SelectTrigger>
            <SelectContent>
              {brands.map((brand) => (
                <SelectItem key={brand} value={brand}>
                  {brand}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="grade">Select Material Grade *</Label>
          <Select value={selectedGrade} onValueChange={setSelectedGrade}>
            <SelectTrigger id="grade" className="mt-2 glass-morphism">
              <SelectValue placeholder="Choose material specification" />
            </SelectTrigger>
            <SelectContent>
              {grades.map((grade) => (
                <SelectItem key={grade} value={grade}>
                  {grade}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {quantityFields('cart')}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Button
            onClick={handleSubmit}
            className="bg-gradient-to-br from-primary to-secondary text-primary-foreground hover:opacity-90 h-11 sm:h-12 text-sm sm:text-base font-semibold"
            disabled={!selectedBrand || !selectedGrade || !validQuantity}
          >
            <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
            Add to Cart
          </Button>
          <Button
            onClick={() => setShowRFQModal(true)}
            variant="outline"
            className="h-11 sm:h-12 text-sm sm:text-base font-semibold"
            disabled={!selectedBrand || !selectedGrade || !validQuantity}
          >
            <Send className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
            Quick RFQ
          </Button>
        </div>
        <p className="text-xs text-center text-muted-foreground">
          Request availability, pricing and delivery terms for your project
        </p>
      </div>
    </div>
  </div>
</div>

          {/* Quick RFQ Modal */}
          <Dialog open={showRFQModal} onOpenChange={setShowRFQModal}>
            <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Quick RFQ</DialogTitle>
                <DialogDescription>
                  Submit your request for {product.name}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                {quantityFields('quick-rfq')}
                <div>
                  <Label htmlFor="name">Full Name *</Label>
                  <Input
                    id="name"
                    placeholder="Your name"
                    value={rfqData.name}
                    onChange={(e) => setRfqData({ ...rfqData, name: e.target.value })}
                    className="mt-2 glass-morphism"
                  />
                </div>
                <div>
                  <Label htmlFor="email">Email *</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="your@email.com"
                    value={rfqData.email}
                    onChange={(e) => setRfqData({ ...rfqData, email: e.target.value })}
                    className="mt-2 glass-morphism"
                  />
                </div>
                <div>
                  <Label htmlFor="phone">Phone *</Label>
                  <Input
                    id="phone"
                    placeholder="+91 9876543210"
                    value={rfqData.phone}
                    onChange={(e) => setRfqData({ ...rfqData, phone: e.target.value })}
                    className="mt-2 glass-morphism"
                  />
                </div>
                <div>
                  <Label htmlFor="company">Company Name</Label>
                  <Input
                    id="company"
                    placeholder="Your company"
                    value={rfqData.company}
                    onChange={(e) => setRfqData({ ...rfqData, company: e.target.value })}
                    className="mt-2 glass-morphism"
                  />
                </div>
                <div>
                  <Label htmlFor="quick-rfq-location">Delivery Location *</Label>
                  <Input
                    id="quick-rfq-location"
                    placeholder="City or site location"
                    value={rfqData.location}
                    onChange={(e) => setRfqData({ ...rfqData, location: e.target.value })}
                    className="mt-2 glass-morphism"
                    required
                  />
                </div>
                <Button
                  onClick={handleQuickRFQ}
                  disabled={quickSubmitting || !validQuantity}
                  className="w-full bg-gradient-to-br from-primary to-secondary text-primary-foreground hover:opacity-90"
                >
                  <Send className="w-4 h-4 mr-2" />
                  Submit RFQ
                </Button>
                <p className="text-xs text-center text-muted-foreground mt-3">
                  📢 You'll receive quote updates via WhatsApp
                </p>
              </div>
            </DialogContent>
          </Dialog>

          {/* Related Products */}
          {relatedProducts.length > 0 && (
            <div className="mt-20">
              {/* <h2 className="text-2xl sm:text-3xl font-bold mb-6 text-center">
                Related Products
              </h2> */}
               <h2 className="text-2xl bg-gradient-to-r from-[#c15738] to-[#5c2d23] bg-clip-text text-transparent sm:text-3xl md:text-4xl font-bold mb-4 text-center">
        Related {" "}
        <span className="text-gradient bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
Products
       </span>
      </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 mt-10">
                {relatedProducts.map((rp) => (
                  <Link
                    key={rp.id}
                    to={`/product/${rp.id}`}
                    className="glass-card-hover group overflow-hidden rounded-xl"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                      <img
                        src={rp.image}
                        alt={rp.name}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                      />
                        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-all duration-500 flex items-center justify-center">
                                                <Button 
                                                  className="bg-gradient-to-r from-primary to-secondary text-white shadow-lg transform translate-y-4 group-hover:translate-y-0 transition-transform duration-500"
                                                  size="sm"
                                                >
                                                  <Eye className="w-4 h-4 mr-2" />
                                                  View Details
                                                </Button>
                                              </div>
                    </div>
                    <div className="p-4">
                      <Badge className="mb-2 bg-primary/10 text-primary text-xs">
                        {categories.find((c) => c.value === rp.category)?.label}
                      </Badge>
                      <h3 className="font-semibold mb-2 line-clamp-2 group-hover:text-primary transition-colors text-sm sm:text-base">
                        {rp.name}
                      </h3>
                      <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2">
                        {rp.description}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Sticky Bottom Bar - Mobile & Tablet Only */}
      <div className="fixed bottom-0 left-0 right-0 z-40 lg:hidden">
        <div className="bg-white/95 backdrop-blur-md border-t border-gray-200 shadow-[0_-4px_20px_rgba(0,0,0,0.1)] px-4 py-3">
          <div className="flex items-center gap-3 max-w-lg mx-auto">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-gray-900 truncate">{product.name}</p>
              <p className="text-xs text-muted-foreground">Choose a quantity and unit</p>
            </div>
            <Button
              onClick={scrollToRFQ}
              className="bg-gradient-to-r from-[#c15738] to-[#5c2d23] text-white hover:opacity-90 h-11 px-6 text-sm font-semibold rounded-xl shadow-lg flex-shrink-0"
            >
              <ShoppingCart className="w-4 h-4 mr-2" />
              Request Quote
            </Button>
          </div>
        </div>
      </div>

      <Footer />
      <ScrollToTop />
      <FloatingActionButtons />
    </div>
    </>
  );
};

export default ProductDetail;
