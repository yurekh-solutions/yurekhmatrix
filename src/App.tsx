import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { I18nextProvider } from "react-i18next";
import { GoogleOAuthProvider } from "@react-oauth/google";
import i18n from "./i18n/config";
import { AuthProvider } from "./contexts/AuthContext";
import Index from "./pages/Index";
import Products from "./pages/Products";
import ProductDetail from "./pages/ProductDetail";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Blogs from "./pages/Blogs";
import BlogPost1 from "./pages/BlogPost1";
import BlogPost2 from "./pages/BlogPost2";
import BlogPost3 from "./pages/BlogPost3";
import BlogPost4 from "./pages/BlogPost4";
import BlogPost5 from "./pages/BlogPost5";
import BlogPost6 from "./pages/BlogPost6";
import HelpCenter from "./pages/HelpCenter";
import TermsOfService from "./pages/TermsOfService";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import FAQs from "./pages/FAQQ";
import Careers from "./pages/Careers";
import RFQ from "./pages/RFQ";
import MaterialInquiry from "./pages/MaterialInquiry";
import MiloAI from "./pages/MiloAI";
import MiloGuideHub from "./pages/MiloGuideHub";
import MyOrders from "./pages/MyOrders";
import OrderTracking from "./pages/OrderTracking";
import TrackInquiry from "./pages/TrackInquiry";
import BuyerChat from "./pages/BuyerChat";
import BuyerLogin from "./pages/BuyerLogin";
import BuyerForgotPassword from "./pages/ForgotPassword";
import BuyerResetPassword from "./pages/ResetPassword";
import BuyerDashboard from "./pages/BuyerDashboard";
import NotFound from "./pages/NotFound";
import IntellectualPropertyPolicy from "./pages/IntellectualPropertyPolicy";
import ScrollToTop from "./components/ScrollToTop";
import GoogleTranslateWidget from "./components/GoogleTranslateWidget";
import FirstVisitLanguageModal from "./components/FirstVisitLanguageModal";
import WhatsAppContact from "./components/WhatsAppContact";
import { applyTranslation } from "./lib/translationUtils";
import SEOHead from "./components/SEOHead";
import ProcurementCategory from "./pages/ProcurementCategory";
import { procurementCategories } from "./data/procurementCategories";
import { isPrerender } from "./lib/leadEvents";

function InquiryAlias() {
  const { search, hash } = useLocation();
  return <Navigate replace to={{ pathname: "/inquiry", search, hash }} />;
}

function PrivateRouteSEO() {
  const { pathname } = useLocation();
  return /^\/(?:my-orders|track\/[^/]+|track-inquiry|chat\/[^/]+|login|forgot-password|reset-password|dashboard)\/?$/i.test(pathname)
    ? <SEOHead title="Buyer account and tracking | RitzYard" noindex /> : null;
}

const queryClient = new QueryClient();

const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || '';

const App = () => {
  const handleLanguageSelect = (langCode: string) => {
    // Change i18n language
    i18n.changeLanguage(langCode);

    // Apply Google Translate for full site translation
    if (langCode !== "en") {
      applyTranslation(langCode, true);
    }
  };

  // Only mount the GoogleOAuthProvider if a Client ID is configured. This lets
  // the app still run locally with Google sign-in disabled.
  const authTree = (
    <AuthProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          {!isPrerender && <GoogleTranslateWidget />}
          {!isPrerender && <FirstVisitLanguageModal onLanguageSelect={handleLanguageSelect} />}
          <WhatsAppContact />
          <BrowserRouter>
            {/* ✅ Correct placement for ScrollToTop */}
            <ScrollToTop />
            <PrivateRouteSEO />

            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/products" element={<Products />} />
              {procurementCategories.map((category) => <Route key={category.slug} path={`/products/${category.slug}`} element={<ProcurementCategory category={category} />} />)}
              <Route path="/product/:id" element={<ProductDetail />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/blogs" element={<Blogs />} />
              <Route path="/blog/1" element={<BlogPost1 />} />
              <Route path="/blog/2" element={<BlogPost2 />} />
              <Route path="/blog/3" element={<BlogPost3 />} />
              <Route path="/blog/4" element={<BlogPost4 />} />
              <Route path="/blog/5" element={<BlogPost5 />} />
              <Route path="/blog/6" element={<BlogPost6 />} />
              <Route path="/help-center" element={<HelpCenter />} />
              <Route path="/terms" element={<TermsOfService />} />
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/faqs" element={<FAQs />} />
              <Route path="/intellectual-property" element={<IntellectualPropertyPolicy />} />
              <Route path="/careers" element={<Careers />} />
              <Route path="/rfq" element={<RFQ />} />
              <Route path="/inquiry" element={<MaterialInquiry />} />
              <Route path="/material-inquiry" element={<InquiryAlias />} />
              <Route path="/get-quote" element={<InquiryAlias />} />
              <Route path="/milo" element={<MiloAI />} />
              <Route path="/milo-guide" element={<MiloGuideHub />} />
              <Route path="/my-orders" element={<MyOrders />} />
              <Route path="/track/:orderId" element={<OrderTracking />} />
              <Route path="/track-inquiry" element={<TrackInquiry />} />
              <Route path="/chat/:inquiryId" element={<BuyerChat />} />
              <Route path="/login" element={<BuyerLogin />} />
              <Route path="/forgot-password" element={<BuyerForgotPassword />} />
              <Route path="/reset-password" element={<BuyerResetPassword />} />
              <Route path="/dashboard" element={<BuyerDashboard />} />
              {/* Catch-all route */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </QueryClientProvider>
    </AuthProvider>
  );

  return (
    <I18nextProvider i18n={i18n}>
      {GOOGLE_CLIENT_ID ? (
        <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
          {authTree}
        </GoogleOAuthProvider>
      ) : (
        authTree
      )}
    </I18nextProvider>
  );
};

export default App;
