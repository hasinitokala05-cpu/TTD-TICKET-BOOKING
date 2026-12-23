# DarshanEase temple data research report

Research assessment date: 2026-12-23.

## Booking and availability status

No public, authorized live-inventory API was confirmed for these temples. The app labels official availability **Not verified live**. Its separately configured DarshanEase dates, times and remaining seat counts are booking records only, never temple inventory. Users are shown a separate external official booking link where one was confirmed. DarshanEase bookings do not collect payment or issue a temple ticket.

Some TTD pages have no visible update date. Their listed prices and operational information are shown as **published by TTD; current confirmation required**, not as guaranteed current prices. Festival arrangements can supersede ordinary schedules.

The DarshanEase booking feature reads explicitly configured dates, times and capacities from `backend/data/slot-seed.json` and stores profiles, bookings and seat counts in MongoDB. Those counts are only DarshanEase booking capacity; they are not temple inventory, official seva tickets, or a guarantee of temple entry. No payment is processed. Edit the seed file directly during development to change its configured windows and capacities.

## Temple-wise findings

| Temple | Officially sourced hours / darshan | Activities and prices found | Booking method | Live availability | Remaining confirmation |
|---|---|---|---|---|---|
| Sri Venkateswara Temple – Tirumala | TTD describes Sarva Darshan as generally 18 hours on normal days and 20 hours on peak days; exact times vary. The homepage displayed 09:30–19:00 and 20:00–00:30 darshan for 23-Dec-2026 only. | TTD pages describe Suprabhatam, Thomala, Sahasra Kalasabhishekam, Tiruppavada, Friday Abhishekam, Vastralankara and Sahasra Deepalankarana. Some undated TTD price entries are included with a re-confirmation warning. | [TTD booking portal](https://ttdevasthanams.ap.gov.in/) | Not verified live | Check current daily programme, quotas, price, entitlements and festival changes. |
| Sri Padmavathi Ammavari Temple – Tiruchanur | Exact opening/closing and public darshan window not confirmed from the cited Arjitha Seva page. Ritual times are displayed separately from darshan. | Official TTD page lists daily, weekly, monthly, annual and permanent services, including Suprabhatam, Sahasranamarchana, Padmavathi Parinayam, Kumkumarchana, weekly sevas, Pushpayagam and permanent sevas. Amounts are published but page has no visible update date. | [TTD booking portal](https://ttdevasthanams.ap.gov.in/) | Not verified live | Current public hours, prices, entitlements and festival calendar. |
| Sri Govindaraja Swamy Temple – Tirupati | TTD says generally 05:00–21:00. | Suprabhatam, Thomala, Sahasranamarchana, Archananthara Darshan, Ekantha Seva, Special Entrance and Quick Darshan, with amounts published on TTD page. Reconfirm current rates. | [TTD booking portal](https://ttdevasthanams.ap.gov.in/) | Not verified live | Current darshan intervals, prices and festival changes. |
| Sri Kapileswara Swamy Temple – Tirupati | Not stated in the official page located. | TTD refers to advance seva booking but the page located does not provide a current activity/price schedule. | [TTD booking portal](https://ttdevasthanams.ap.gov.in/) | Not verified live | Hours, full seva list, prices, eligibility and quota. |
| Sri Kodandarama Swamy Temple – Tirupati | TTD lists 05:00–21:00; detailed public darshan windows not listed. | Suprabatham, Archana, weekly Abhishekam, Saturday Unjal Seva, Punarvasu Nakshatram Kalyanotsavam and Ekantha Seva are named; exact times and prices not stated on the cited page. | [TTD booking portal](https://ttdevasthanams.ap.gov.in/) | Not verified live | Current pricing and ritual schedules. |
| Sri Kalyana Venkateswara Swamy Temple – Srinivasa Mangapuram | General public opening/closing not confirmed in cited table. Ritual times include Suprabatham and other daily/weekly services. | TTD lists daily and weekly services including Suprabatham, Thomala, Sahasranama Archana, Nithyabhishekam, Arjita Brahmotsavam, Veda Aseervachanam, Swarna Pushparchana, Abhishekam, Vastralankara, Unjal Seva and annual festivals. Prices are published on an undated page; reconfirm. | [TTD booking portal](https://ttdevasthanams.ap.gov.in/); TTD page also gives temple contact guidance. | Not verified live | Public visiting hours, current prices/entitlements and festival dates. |
| Sri Kalahasteeswara Temple – Srikalahasti | Not verified from an accessible official source. | No activity list or price displayed because authoritative current data was not confirmed. | Official URL/portal not confirmed. | Not verified live | Official administration/source, hours, sevas, prices and booking method. |
| Sri Kanipakam Vinayaka Temple – Kanipakam | Current hours not verified from accessible official page content. | Official site identified, but current activities/prices were not extracted from its dynamic pages. | [Sri Kanipakam Devasthanam official site](https://srikanipakadevasthanam.org/en-in/home) | Not verified live | Hours, schedules, prices, eligibility and live inventory. |
| Sri Vedanarayanaswami Temple – Nagalapuram | TTD lists 05:30–20:30 general temple hours; detailed darshan windows not listed. | Suprabatham, Archana, weekly Abhishekam, Friday/Saturday Unjala Seva and Kalyanotsavam are named; prices not listed in cited table. TTD describes Surya Puja for five days in March, typically 24–28 March, but dates vary by year. | [TTD booking portal](https://ttdevasthanams.ap.gov.in/) | Not verified live | Exact seva times/prices and current Surya Puja dates. |
| Sri Prasanna Venkateswara Swamy Temple – Appalayagunta | TTD lists 05:45–20:00 overall, with several Sarvadarshanam intervals and ritual breaks. Page update date is not shown. | Suprabatham, Thomalaseva, Archana, Friday Abhishekam, Saturday Unjala Seva, monthly Sravana Nakshatram Kalyanotsavam, Ekantha Seva. TTD publishes ₹5 Archana/Harathi, ₹30/person Friday Abhishekam and ₹300/person monthly Kalyanotsavam; confirm current amounts and eligibility. | [TTD booking portal](https://ttdevasthanams.ap.gov.in/) | Not verified live | Current prices, exact Friday schedule and ticket eligibility. |
| Sri Palli Kondeswara Swamy Temple – Surutapalli | Not verified from an accessible official source. | No activities or prices displayed pending authoritative confirmation. | Official URL/portal not confirmed. | Not verified live | Official administration/source, schedule, activities, prices and booking method. |

## Official source URLs consulted

- TTD home and date-specific programme: https://www.tirumala.org/
- TTD Tiruchanoor seva details: https://www.tirumala.org/PatAtThiruchanoorSevas.aspx
- TTD Tirupati temples: https://www.tirumala.org/TemplesAtTirupathi.aspx
- TTD outside-temple programmes: https://www.tirumala.org/MoreTemples.aspx
- TTD Appalayagunta information: https://www.tirumala.org/TemplesAtTiruchanoor.aspx
- TTD Sarva Darshan: https://www.tirumala.org/Sarvadarshanam.aspx
- TTD weekly sevas: https://www.tirumala.org/WeeklySevas.aspx
- TTD annual/periodical sevas: https://www.tirumala.org/AnnualSevas.aspx
- TTD advance booking guidance: https://www.tirumala.org/Advancebooking.aspx
- Kanipakam official Devasthanam site: https://srikanipakadevasthanam.org/en-in/home

This report distinguishes ritual times from public darshan, and published historical page data from confirmed-current data. Where authoritative information was not available, it is marked unavailable rather than estimated.
