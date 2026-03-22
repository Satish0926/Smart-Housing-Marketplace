import { Outlet } from "react-router-dom";
import CompareTray from "../components/CompareTray";
import MobileNav from "../components/MobileNav";
import PageTransition from "../components/PageTransition";
import TopNavbar from "../components/TopNavbar";

function DashboardLayout() {
  return (
    <div className="relative min-h-screen">
      <div className="mx-auto max-w-[1400px] px-3 pb-8 pt-2 sm:px-5 sm:pb-10 sm:pt-3 lg:px-8">
        <TopNavbar />
        <main className="min-w-0 pb-24 xl:pb-8">
          <PageTransition className="fade-up">
            <Outlet />
          </PageTransition>
        </main>
      </div>
      <MobileNav />
      <CompareTray />
    </div>
  );
}

export default DashboardLayout;
