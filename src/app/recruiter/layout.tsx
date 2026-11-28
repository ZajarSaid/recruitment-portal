import { StaffWorkspace } from "@/components/staff-workspace";
import { getCurrentUser } from "@/lib/dal";
import { adminSections, recruiterSections } from "@/lib/staff-navigation";

export default async function RecruiterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = (await getCurrentUser())?.role === "ADMIN";
  return (
    <StaffWorkspace
      title={admin ? "Administrator workspace" : "Recruiter workspace"}
      sections={admin ? adminSections : recruiterSections}
    >
      {children}
    </StaffWorkspace>
  );
}
