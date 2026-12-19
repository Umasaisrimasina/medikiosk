import { Route, Routes } from "react-router-dom";
import { EmergencyHost } from "./emergency/EmergencyHost";
import Welcome from "./pages/Welcome";
import Language from "./pages/Language";
import Home from "./pages/Home";
import Voice from "./pages/Voice";
import Scan from "./pages/Scan";
import Kiosk from "./pages/Kiosk";
import Done from "./pages/Done";
import DoctorLayout from "./doctor/DoctorLayout";
import DoctorQueue from "./pages/DoctorQueue";
import DoctorPatient from "./pages/DoctorPatient";

/** Route table: kiosk flow and doctor dashboard. */
export default function App() {
  return (
    <>
    <Routes>
      <Route path="/" element={<Welcome />} />
      <Route path="/language" element={<Language />} />
      <Route path="/home" element={<Home />} />
      <Route path="/voice" element={<Voice />} />
      <Route path="/scan" element={<Scan />} />
      <Route path="/kiosk" element={<Kiosk />} />
      <Route path="/done" element={<Done />} />
      <Route element={<DoctorLayout />}>
        <Route path="/doctor" element={<DoctorQueue />} />
        <Route path="/doctor/:id" element={<DoctorPatient />} />
      </Route>
    </Routes>
    <EmergencyHost />
    </>
  );
}
