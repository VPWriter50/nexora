/*
NEXORA read-only Data API browser check
Run in DevTools Console on https://nexora-60v.pages.dev/ after the app has loaded.

Run once signed OUT (public/anon check), then sign IN and run again
(authenticated catalogue + private-row ownership check). Repeat the signed-in
run with a second existing account to perform a two-account isolation check.

Safety:
- Uses the app's existing NEXORA_AUTH_CLIENT; never asks for or prints tokens.
- Performs SELECT requests only. No inserts, updates, deletes, auth changes,
  local-storage writes, or database/schema changes.
- Private checks select only owner identifiers, never note contents or labels.
- A result marked INCONCLUSIVE is not a pass.
*/
(async () => {
  const client = typeof NEXORA_AUTH_CLIENT !== "undefined" ? NEXORA_AUTH_CLIENT : null;
  if (!client) {
    console.error("NEXORA check: app Supabase client is not available in this page context.");
    return;
  }

  const report = [];
  const add = (name, status, detail) => report.push({ check: name, status, detail });
  const safeError = error => {
    if (!error) return "No error";
    return [error.code || "no-code", error.status || "no-status"].join(" / ");
  };
  const countCheck = async (name, table) => {
    try {
      const { count, error } = await client.from(table).select("*", { count: "exact", head: true }).limit(1);
      if (error) add(name, "FAIL", safeError(error));
      else add(name, "PASS", "Data API returned count " + count);
    } catch (error) {
      add(name, "FAIL", safeError(error));
    }
  };

  let user = null;
  try {
    const { data, error } = await client.auth.getUser();
    if (error) throw error;
    user = data?.user || null;
  } catch (error) {
    add("Auth session lookup", "FAIL", safeError(error));
  }

  add("Session mode", user ? "INFO" : "INFO", user ? "Signed in; user ID " + user.id.slice(0, 8) + "… (not a credential)" : "Signed out; anon/public mode");

  await countCheck("Registry: ecosystems", "ecosystems");
  await countCheck("Registry: tokens", "tokens");

  if (!user) {
    add("Authenticated catalogue views", "SKIPPED", "Sign in and rerun to test authenticated access.");
    add("Private-row ownership", "SKIPPED", "Sign in and rerun to test RLS ownership.");
    console.table(report);
    console.info("Anon/public pass: registry counts only. Now sign in and rerun this script.");
    return;
  }

  for (const view of [
    "v_research_project_catalog",
    "v_research_project_evidence",
    "v_research_project_funding",
    "v_research_project_founders"
  ]) {
    await countCheck("Catalogue view: " + view, view);
  }

  const ownershipChecks = [
    { table: "user_profiles", ownerColumn: "id" },
    { table: "user_watchlist_items", ownerColumn: "user_id" },
    { table: "research_notes", ownerColumn: "user_id" }
  ];

  for (const item of ownershipChecks) {
    try {
      const { data, error } = await client.from(item.table)
        .select(item.ownerColumn)
        .limit(1001);
      if (error) {
        add("Private ownership: " + item.table, "FAIL", safeError(error));
        continue;
      }
      if (!Array.isArray(data)) {
        add("Private ownership: " + item.table, "INCONCLUSIVE", "Response was not an array.");
        continue;
      }
      if (data.length > 1000) {
        add("Private ownership: " + item.table, "INCONCLUSIVE", "More than 1,000 rows; bounded check cannot establish full-table ownership.");
        continue;
      }
      const foreignRows = data.filter(row => row[item.ownerColumn] !== user.id).length;
      add(
        "Private ownership: " + item.table,
        foreignRows === 0 ? "PASS" : "FAIL",
        data.length + " visible row(s); " + foreignRows + " row(s) with a different owner ID."
      );
    } catch (error) {
      add("Private ownership: " + item.table, "FAIL", safeError(error));
    }
  }

  console.table(report);
  console.info("Repeat while signed in to a second existing account. Each run must show zero foreign-owner rows. This is a read-only browser/API check; it does not test account switching inside one page or prove isolation beyond the returned bounded rows.");
})();
