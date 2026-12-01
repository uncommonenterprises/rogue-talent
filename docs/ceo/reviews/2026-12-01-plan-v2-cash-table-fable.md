# Fable review - plan v2 cash table and FCF arithmetic (01/12/2026)

Reviewer: advisor agent (Fable), read-only.
Document: `docs/ceo/strategy/2026-11-30-international-plan-and-fcf-v2-DRAFT.md`. Earlier review: `docs/ceo/reviews/2026-11-30-international-plan-fable.md`.

**Verdict: agree with changes. v2 is board-ready with the listed edits.** The arithmetic is sound; no error moves the answer by more than a few percent. The headline no longer matches v2's own tables: the range is stale, the central figure ignores the international mix, the timing is optimistic, and the slow-case cash figure has no workings. Stripe prices and law not re-checked today; 2027-2031 volumes are assumptions.

## Recomputed figures

- **One UK booking (low / mid / high):** what we keep GBP 31.25 / 45.55 / 74.23; pence per GBP 1 of bookings 10.4p / 11.4p / 12.4p (v2 high says 12.3p). Rounding only. If VAT came out of the 15%: 8.0p / 9.0p / 9.9p.
- **Running costs:** column totals GBP 1.45m, 1.11m, 0.548m all add up.
- **GBP 1m FCF needs:** profit before tax GBP 1.33m; GMV GBP 26.8m / 21.4m / 15.3m; bookings a year 89,300 / 53,600 / 25,500; fee revenue GBP 4.0m / 3.2m / 2.3m. Correct.
- **International:** US domestic GBP 23.0m; cross-border GBP 32.6m; blend 10.5p gives GBP 23.3m, about 58,000 bookings a year (about 1,120 a week). Correct; v2 does not state the bookings.
- **Year-by-year cash:** 2027 -45k; 2028 -165k (cum -210k); 2029 -255k (cum **-465k**); 2030 +310k; 2031 +990k (cum +835k). Correct. Peak GBP 465k, or 490k with the GBP 25k reserve. GBP 1m in 2032 needs 17-21% growth on 2031.

## Errors and corrections

| # | Severity | Problem | Corrected |
| --- | --- | --- | --- |
| E1 | High | GBP 31m upper bound matches no v2 row | GBP 15m to 27m on the decided VAT treatment (about 35m only if VAT comes out of the fee) |
| E2 | High | Headline uses UK-only economics | About GBP 23m, about 58,000 bookings a year, fee revenue about GBP 3.5m; show 21m as UK-only |
| E3 | High | "Year four to six" contradicts the table | Year six (2032) central, later if slow |
| E4 | High | Slow-case GBP 1.2m has no workings | Describe as "we spend to plan and bookings come in at 60%" (about GBP 1.05m peak end 2030); if gates truly delay spend, about GBP 0.25m |
| E5 | Medium | Cash table uses 10.9p for 2030-31; blend is 10.5p | At 10.5p: 2030 +260k, 2031 +916k (about 0.69m after tax). Pick one rate |
| E6 | Medium | 2031 after-tax assumes losses surrendered to LGDG | Without relief: after tax about GBP 0.78m; with relief 0.74m |
| E7 | Medium | Group relief overstated and partly a US loss | Central GBP 0.35m-0.4m; slow-case 0.9m is best case |
| E8 | Low | Peak is year-end and excludes the reserve | Say GBP 0.5m-0.6m central |
| E9 | Medium | 2028 has GBP 50k US set-up before Gate 2 | State it needs its own later board approval; Q4 does not approve it |
| E10 | Low | Rounding | 74.23 / 12.4p; 31.25; 45.55 |

## VAT against B18

Treatment right (VAT on top, not revenue; card fee on the VAT-inclusive total). Edits: (1) replace "'+ VAT' pricing agreed in B18" with "VAT added on top at checkout once registered; headline stays one flat 15% (B18)"; (2) one line that no VAT is charged until registered (mid case GBP 45.80 kept); (3) clients who cannot reclaim VAT effectively pay 18% - commercial point for the headline, cover in the accountant brief; (4) consumer prices must include VAT, so the Terms should confirm clients book in the course of business (solicitor wording). Fee for business clients abroad should be outside UK VAT; accountant to confirm.

## Earlier findings

F1 adopted but stale (E1); F2 addressed except marketing (add a sensitivity line: GBP 500k marketing moves the blend from about 23m to 25.7m); F3-F14 addressed.

## Questions for the board

| # | Question | Fable's recommendation |
| --- | --- | --- |
| Q1 | Pursue a plan where GBP 1m FCF needs about GBP 23m of bookings a year, around 2032, peak cash about GBP 0.5m-0.6m (about 1.2m if we spend to plan and bookings disappoint)? | Yes, on condition every stage stays gated |
| Q2 | A 2027 spending ceiling instead of a total envelope? | Yes: GBP 100k, no hires, plus GBP 25k reserve held as cash |
| Q3 | No foreign launch until London shows agreed evidence? | Yes: 40% of clients rebooking within 90 days, plus a measured leakage rate |
| Q4 | No-spend desk reviews of the US, Germany and the Netherlands? | Yes, no commitment to New York; the GBP 50k US set-up is a separate later approval |
| Q5 | Trigger for a paid operations and safety lead, likely Felix? | Yes: reviewer load above about 5 hours a week for 4 weeks, or opening outside UK hours |

Fact request: LGDG's actual average model booking value and bookings a year (drives the 2027 figure).

**Biggest risk:** the board reads "GBP 21m, year four to six" and later finds the tables say GBP 23m and year six. E1-E3 fix this.
