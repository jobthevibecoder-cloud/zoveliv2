# ZOVELI V2 — Global Legal & Compliance Register

Status: preliminary requirements map, not a legal opinion. Reviewed 19 December 2026. Applicability depends on operator establishment, user/provider location, transaction and processing location, thresholds and service type. Qualified local counsel must approve each market before launch.

## Product legal questions
ZOVELI is a tourism discovery and planning product and may become an online marketplace. Food is first. Determine the marketplace role (intermediary, agent, reseller or supplier), consumer contract formation, trader verification, food licences/hygiene/allergen disclosure, tourism/travel package status if services are bundled, local tax/VAT/GST, payment services/escrow/payout regulation, advertising/reviews, accessibility, IP and insurance.

## Global baseline
Data minimisation, purpose limitation, transparent notice, lawful basis, rights workflows, subprocessor register, written processor terms, transfer assessment, retention schedule, deletion/anonymisation, incident response, consumer price/trader transparency, provider vetting and truthful reviews. No dark patterns or misleading verification.

## Jurisdiction screening
| Jurisdiction | Trigger | Controls to map | Launch gate |
|---|---|---|---|
| Kenya — Data Protection Act 2019, General Regulations 2021 and ODPC guidance | Operator or processing nexus in Kenya | Registration where required; controller/processor roles; notice; rights; DPIA screening; cross-border safeguards and documentation. ODPC guidance says processors notify controllers within 48h; controllers notify Commissioner without undue delay and within 72h. | Confirm registration, local contact, transfer safeguards and breach procedure. |
| EU/EEA — GDPR | Establishment or offering/monitoring individuals in EU/EEA | Lawful basis per purpose; notice Arts 13/14; rights Arts 15–22; processor terms Art 28; security Art 32; breach Art 33; international transfers Chapter V; DPIA Art 35 where high risk; DPO/representative where required. | Determine scope, DPO/representative, records, adequacy/SCC transfer mechanisms. |
| EU — DSA marketplace provisions | Platform lets consumers conclude distance contracts with traders, subject to scope/exemptions | Trader traceability under Art 30, including identity/contact/address, identification, payment account and trade-register data where applicable; assess other DSA duties. | No EU trader listings before required trader onboarding and applicable DSA analysis. |
| EU — Consumer Rights Directive 2011/83/EU and national laws | Consumer distance contract for services/content/goods | Pre-contract disclosures, total price, trader identity and withdrawal information. Loss of withdrawal for fully performed service needs prior express consent and acknowledgement; food/perishable goods and dated leisure services have relevant exceptions. | Market-specific checkout and cancellation rules. No blanket no-refund clause. |
| UK — UK GDPR, DPA 2018, PECR and consumer rules | UK establishment or offering services in UK | Privacy notice, lawful basis, rights, processor terms, international transfer mechanism, ICO notification within 72h where reportable, PECR controls for non-essential storage/marketing and consumer disclosure. | DPO/representative screening, transfer review and consent design. |
| South Africa — POPIA and Consumer Protection Act | Responsible-party/operator or processing nexus | Lawful processing, notice, rights, operator agreement, section 72 transfers, section 22 security compromise notice. Information Regulator states all compromises are reportable, without low-risk exception, as soon as reasonably possible. | Information Officer/registration check, operator terms, transfers and breach workflow. |
| US — federal/state privacy and consumer laws, incl. CCPA/CPRA where in scope | US consumer data with state/business threshold triggers | Privacy notice, consumer rights, sale/share/targeted ad opt-outs, sensitive/precise location controls, processor contracts, breach notification, FTC unfair/deceptive conduct. CCPA does not apply to every business; test thresholds and exemptions. | State-by-state nexus and threshold matrix, opt-out/GPC review. |
| Singapore — PDPA | Organisation processes personal data in Singapore | Purpose/notification, consent and exceptions, access/correction, retention, overseas transfer comparable protection, DPO, notifiable-breach assessment. | DPO/contact and transfer safeguards. |
| Brazil — LGPD | Processing in Brazil or targeting individuals there | Lawful bases, notices, rights, security, incident notification, international transfers and ANPD rules. | Local role/contact, legal basis and transfer assessment. |
| India — DPDP Act 2023 and rules/commencement instruments | Data Fiduciary processes digital personal data in India or offers goods/services there | Notice, consent/specified uses, rights/grievance, safeguards, breach and children's data. Commencement can be phased; verify effective provisions at launch. | Local counsel confirms commencement/rules effective on launch date. |
| Canada — PIPEDA and provincial laws, including Quebec Law 25 | Canadian commercial activity/provincial nexus | Meaningful consent, accountability, access, safeguards, breach record/notification; Quebec PIAs and written terms for certain out-of-Quebec transfers. | Provincial scope and transfer review. |
| Australia — Privacy Act 1988, Australian Consumer Law, state food rules | Australian nexus and Privacy Act coverage/threshold tests | APP privacy notice, access/correction, cross-border accountability, eligible breach notification, consumer guarantees and state food compliance. | Confirm coverage/exemptions effective at launch and local food licensing. |

## Market launch checklist
Record signed market brief: operator entity; legal role; DPO/representative/Information Officer; controller/processor map; applicable Acts/commencement; provider licences; consumer disclosures; payment/tax treatment; lawful-basis matrix; notice and rights workflow; transfer mechanism; breach contact/clocks; child age threshold; cookie/marketing rules; retention; registration; complaints/insurance/dispute resolution. No market goes live before sign-off.

## Product implications
1. Registered operator name/address and monitored privacy contact must be published before launch.
2. Provider onboarding must verify trader details/licences and keep private evidence inaccessible publicly.
3. Checkout identifies contracting trader/provider, price, currency, fees/tax, service and cancellation/withdrawal position.
4. Food listings disclose ingredients/allergens accurately; verification is not a food-safety certification.
5. Refunds, settlement, commissions, taxes and held funds need payment/legal review.
6. Do not accidentally become a regulated package-travel organiser by bundling travel services.
7. Never claim global GDPR compliance based on this register.

## Primary authorities
Kenya ODPC data protection policy guidance (2026): https://odpc.go.ke/wp-content/uploads/2026/07/ODPC-%E2%80%93-Guidance-Note-for-Data-Protection-Policies.pdf
Kenya ODPC cross-border transfer guidance (2026): https://odpc.go.ke/wp-content/uploads/2026/09/ODPC-%E2%80%93-Guidance-Notes-for-Cross-border-Data-Transfers.pdf
EU GDPR: https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/
EU Digital Services Act: https://eur-lex.europa.eu/eli/reg/2022/2065
EU Consumer Rights Directive: https://eur-lex.europa.eu/eli/dir/2011/83/oj/eng
UK ICO breach guide: https://ico.org.uk/for-organisations/report-a-breach/personal-data-breach/personal-data-breaches-a-guide/
South Africa Information Regulator POPIA FAQ: https://inforegulator.org.za/popia/
NIST SSDF: https://csrc.nist.gov/pubs/sp/800/218/final
OWASP ASVS 5.0: https://asvs.owasp.org/

Review quarterly and before each market, material new feature, processor, payment model or legal change.
