import { Route, Routes, useLocation } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { DemoButton } from "./components/DemoButton";
import { EmergencyHost } from "./emergency/EmergencyHost";
import Welcome from "./pages/Welcome";
import Language from "./pages/Language";
import Home from "./pages/Home";
import Voice from "./pages/Voice";
import Scan from "./pages/Scan";
import Kiosk from "./pages/Kiosk";
import Styleguide from "./pages/Styleguide";
import Done from "./pages/Done";
import DoctorLayout from "./doctor/DoctorLayout";
import DoctorQueue from "./pages/DoctorQueue";
import DoctorPatient from "./pages/DoctorPatient";

/** Route table: kiosk flow and doctor dashboard. */
export default function App() {
  const { pathname } = useLocation();
  const reduce = useReducedMotion();
  const kioskScreen = !pathname.startsWith("/doctor");
  return (
    <>
    <motion.div key={kioskScreen ? pathname : "doctor"}
      initial={reduce || !kioskScreen ? false : { opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.26, ease: "easeOut" }}>
    <Routes>
      <Route path="/" element={<Welcome />} />
      <Route path="/language" element={<Language />} />
      <Route path="/home" element={<Home />} />
      <Route path="/voice" element={<Voice />} />
      <Route path="/scan" element={<Scan />} />
      <Route path="/kiosk" element={<Kiosk />} />
      <Route path="/styleguide" element={<Styleguide />} />
      <Route path="/done" element={<Done />} />
      <Route element={<DoctorLayout />}>
        <Route path="/doctor" element={<DoctorQueue />} />
        <Route path="/doctor/:id" element={<DoctorPatient />} />
      </Route>
    </Routes>
    </motion.div>
    <DemoButton />
    <EmergencyHost />
    </>
  );
}
