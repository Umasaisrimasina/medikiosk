import { Outlet, useNavigate } from "react-router-dom";
import { StaffAlertToast } from "../components/StaffAlertToast";
import { AlertsProvider, useAlerts } from "./AlertsContext";

function Toasts() {
  const { pending } = useAlerts();
  const nav = useNavigate();
  return <StaffAlertToast alerts={pending} onView={() => { nav("/doctor"); document.getElementById("alert-cards")?.scrollIntoView({ behavior: "smooth" }); }} />;
}

/** Wraps the doctor routes so alerts, toast, chime and title flash work on every doctor page. */
export default function DoctorLayout() {
  return (
    <AlertsProvider>
      <Outlet />
      <Toasts />
    </AlertsProvider>
  );
}
