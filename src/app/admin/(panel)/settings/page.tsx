import { requireAdmin } from "@/lib/admin-auth";
import { getSettings } from "@/lib/settings";
import { SettingsForms } from "./settings-forms";

export default async function SettingsPage() {
  await requireAdmin();
  const { rates, purchaseNotice } = await getSettings();
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Settings</h1>
        <p className="text-sm text-muted-foreground">Each card saves on its own and applies to new checkouts straight away.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 [&>*]:h-fit">
        <SettingsForms rates={rates} notice={purchaseNotice} />
      </div>
    </div>
  );
}
