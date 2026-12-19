# V2 Data Inventory

| Data | Purpose | Access | Retention position |
|---|---|---|---|
| Auth account: ID/email | Authentication and support | User and restricted operations | Account lifecycle, then delete/anonymise unless law/claims require retention |
| Profile: name/locale/timezone/country | Personalised display | User | While account active or as required |
| Saved places | User-selected collection | Owner | Until user removes/account closes |
| Itineraries | Day planning | Owner | Until user deletes/account closes |
| Provider vetting (not active) | Eligibility and compliance checks | Restricted reviewers | Only necessary verification period |
| Booking/payment (not active) | Contract, service and accounting | Customer, relevant supplier, finance/admin | Statutory financial/dispute periods by market |
| Support | Resolve user requests | User and support team | Case closure plus defined schedule |
| Privacy requests | Rights/complaint evidence | User and privacy function | Retain evidence required to show response |
| Consent | Evidence choice and withdrawal | User/privacy function | While necessary to prove consent state |
| Security logs | Security and abuse response | Restricted security/admin | Short documented schedule; never store secrets |

RLS is enabled on all exposed application tables. The signup trigger assigns only traveller. Client cannot insert/update privileged roles, payment, booking, provider verification, moderation or audit state. Minimise logs and analytics. Complete a retention schedule and processor/transfer register before public launch.
