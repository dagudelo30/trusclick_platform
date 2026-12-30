import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Anuncios from "./modules/Anuncios";
import CompetitorIntelligence from "./modules/CompetitorIntelligence";
import Dashboard from "./modules/Dashboard";
import DataCenter from "./modules/DataCenter";
import LogisticsIntelligence from "./modules/LogisticsIntelligence";
import MarketingIntelligence from "./modules/MarketingIntelligence";
import Paginas from "./modules/Paginas";
import Pedidos from "./modules/Pedidos";
import ProblemIntelligence from "./modules/ProblemIntelligence";
import ProductDetail from "./modules/ProductDetail";
import ProductIntelligence from "./modules/ProductIntelligence";
import ProductosDeHoy from "./modules/ProductosDeHoy";
import ProductTesting from "./modules/ProductTesting";
import ProfitCalculator from "./modules/ProfitCalculator";
import SalesIntelligence from "./modules/SalesIntelligence";
import Settings from "./modules/Settings";
import Tienda from "./modules/Tienda";
import TallerDeImagenes from "./modules/TallerDeImagenes";
import TrendRadar from "./modules/TrendRadar";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="productos-de-hoy" element={<ProductosDeHoy />} />
        <Route path="paginas" element={<Paginas />} />
        <Route path="anuncios" element={<Anuncios />} />
        <Route path="pedidos" element={<Pedidos />} />
        <Route path="tienda" element={<Tienda />} />
        <Route path="taller-de-imagenes" element={<TallerDeImagenes />} />
        <Route path="product-intelligence" element={<ProductIntelligence />} />
        <Route path="product-intelligence/:id" element={<ProductDetail />} />
        <Route path="trend-radar" element={<TrendRadar />} />
        <Route path="problem-intelligence" element={<ProblemIntelligence />} />
        <Route path="competitor-intelligence" element={<CompetitorIntelligence />} />
        <Route path="profit-calculator" element={<ProfitCalculator />} />
        <Route path="marketing-intelligence" element={<MarketingIntelligence />} />
        <Route path="product-testing" element={<ProductTesting />} />
        <Route path="sales-intelligence" element={<SalesIntelligence />} />
        <Route path="logistics-intelligence" element={<LogisticsIntelligence />} />
        <Route path="data-center" element={<DataCenter />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
