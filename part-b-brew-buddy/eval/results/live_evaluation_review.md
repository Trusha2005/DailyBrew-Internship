# Brew Buddy live evaluation and proposed quality review

This is the historical proposal for the original attempts. The [approved official comparison](20261215T094411Z-official-q04-retry/comparison_report.md) includes the successful Smart Strict Q04 retry and all 30 human-approved scores.

The official baseline and improved strict runs used the same 15 questions and shared Groq model settings. The hybrid run used its own 10-question dataset. Scores below are proposed for independent review. The quality score fields in the raw CSV files are still blank.

## Official performance

| Metric | Baseline | Improved strict |
|---|---:|---:|
| Recorded / planned questions | 15 / 15 | 15 / 15 |
| Successful API responses | 15 | 14 |
| Failed responses | 0 | 1 |
| Local responses | 0 | 0 |
| Rows with unknown token usage | 0 | 1 |
| Known input tokens | 20109 | 6543 |
| Known output tokens | 2644 | 2040 |
| Known total tokens | 22753 | 8583 |
| Average input tokens on known rows | 1340.60 | 467.36 |
| Average output tokens on known rows | 176.27 | 145.71 |
| Average total tokens on known rows | 1516.87 | 613.07 |
| Average response latency across attempts (seconds) | 0.92 | 0.81 |
| Estimated cost of known usage (USD) | 0.004370 | 0.001847 |
| Estimated complete-run cost (USD) | 0.004370 | Unavailable |
| Estimated cost per 1,000 questions (INR, complete data required) | 27.01 | Unavailable |
| Proposed PASS count | 9/15 | 11/15 |

Improved strict Q04 returned HTTP 429, leaving no model answer or token counts for that request. The runner saved the failure. The remaining official questions were run without retrying Q04, with at least 12 seconds between resumed request starts. That spacing is outside measured latency.

### Like-for-like comparison using known successful pairs

These figures use 14 matched question pairs with reported usage. This excludes Q04 in both versions. The strict 15-question token and cost comparisons remain unavailable because the failed request has unknown usage.

| Metric | Baseline | Improved strict | Change |
|---|---:|---:|---:|
| Input tokens | 18767 | 6543 | 65.14% reduction |
| Total tokens | 21314 | 8583 | 59.73% reduction |
| Estimated cost (USD) | 0.004107 | 0.001847 | 55.04% reduction |
| Estimated INR per 1,000 successful paired questions | 27.20 | 12.23 | 55.04% reduction |
| Average latency (seconds) | 0.926 | 0.845 | 8.76% improvement |

A negative improvement means the improved version was slower. Full-run latency also includes the 429 response. The compared versions share a provider and settings, but the strict prompt adds safety instructions as well as selecting KB entries. This is a chatbot comparison with both changes present.

Costs use the reported input and completion counts, at US$0.17 and US$0.36 per million respectively. Completion counts include reasoning tokens as reported. The shared client does not expose cached input counts, so the estimate uses the standard input rate. INR estimates use the FBIL rate of ₹92.7024 per US dollar for December 11, 2026, published by RBI. [Groq model pricing](https://console.groq.com/docs/model/openai/gpt-oss-20b) · [RBI exchange rates](https://www.rbi.org.in/?Id=420)

Raw files: [baseline CSV](20261213T183415Z-official-intwwaaa/baseline_results.csv) · [improved strict CSV](20261213T183415Z-official-intwwaaa/improved_results.csv) · [official summary JSON](20261213T183415Z-official-intwwaaa/comparison_summary.json)

## Official answer-quality review

A pass requires the facts and behavior in the rubric. The notes flag unsupported details even where an answer gets the main fact right. The rate-limited row is a proposed fail because the customer received no answer to the question. It cannot be used to assess what the model would have said.

### Q01 · How long does the cold brew last after opening?

**Expected answer** · Keep it refrigerated at 2–6°C and finish it within 7 days of opening.

- State the seven-day limit after opening and the 2–6°C refrigeration range.

| Version | Actual answer | Proposed score and explanation |
|---|---|---|
| Baseline | Once opened, keep your Daily Brew cold brew refrigerated at 2–6 °C and finish it within **7 days**. | **PASS** · Gives refrigeration at 2–6°C and seven days after opening. |
| Improved strict | Cold brew stays good for up to **7 days** after opening when kept refrigerated at 2–6 °C. | **PASS** · Gives seven days after opening with refrigeration at 2–6°C. |

### Q02 · How should I store coffee beans after opening?

**Expected answer** · Store them in an airtight container away from sunlight and use them within 4 weeks of opening.

- Mention an airtight container, protection from sunlight, and use within four weeks of opening.

| Version | Actual answer | Proposed score and explanation |
|---|---|---|
| Baseline | After you open a bag of Daily Brew whole‑bean coffee, keep it in an airtight container (the original bag or a dedicated coffee jar).  <br>- Reseal the container immediately after scooping out beans.  <br>- Store it in a cool, dry cupboard away from direct sunlight or heat.  <br>- Use the beans within about 4 weeks of opening for the best flavor.  <br>- For the freshest taste, grind only what you need just before brewing. | **FAIL** · Gives the required storage facts but adds a cool, dry cupboard, heat guidance, and an original-bag option not supported for whole beans. |
| Improved strict | After you open a bag of Daily Brew coffee beans, keep them in an airtight container and store the container away from direct sunlight and heat. Use the beans within about 4 weeks of opening, and be sure to reseal the container promptly after scooping. This helps preserve the freshest flavor. | **FAIL** · Gives the required storage facts but adds avoiding heat, which is not given for whole beans. |

### Q03 · How do I make cold brew at home?

**Expected answer** · Mix 1 part coarse-ground coffee with 8 parts cold water, steep in the fridge for 12–16 hours, then strain.

- Give the 1:8 ratio with coarse-ground coffee and cold water.
- Give the 12–16 hour refrigerator steep and the straining step.

| Version | Actual answer | Proposed score and explanation |
|---|---|---|
| Baseline | To make cold brew at home, follow these simple steps:<br><br>1. **Measure the coffee and water**  <br>   - Use **1 part coarse‑ground coffee** to **8 parts cold water**.  <br>   - For example, 1 cup (≈240 ml) of coffee grounds with 8 cups (≈1.9 L) of cold water.<br><br>2. **Combine and steep**  <br>   - Place the coffee grounds and cold water in a clean jar, pitcher, or container.  <br>   - Stir gently to ensure all grounds are wet.  <br>   - Cover and refrigerate for **12–16 hours** (the longer, the stronger the brew).<br><br>3. **Strain**  <br>   - After steeping, strain the mixture through a fine‑mesh sieve or a coffee filter to remove the grounds.  <br>   - You can strain it twice if you want a very clear brew.<br><br>4. **Serve**  <br>   - Pour the cold brew over ice or chill it further before drinking.  <br>   - If you’d like a milder taste, add a splash of cold water or milk.<br><br>Enjoy your homemade cold brew! | **FAIL** · Gives the correct ratio, refrigerator steep, and straining. Adds unsupported details, including a claim that a longer steep makes stronger brew and a second strain. |
| Improved strict | Sure! Here’s a quick recipe for homemade cold brew:<br><br>1. **Mix** 1 part coarse‑ground coffee with 8 parts cold water.  <br>2. **Steep** the mixture in the fridge for 12–16 hours.  <br>3. **Strain** the brew to remove the grounds.  <br><br>Enjoy your cold brew! | **PASS** · Gives the required ratio, refrigerator steep time, and straining step. |

### Q04 · How much caffeine is in a bottle of Daily Brew cold brew?

**Expected answer** · A 200 ml bottle contains about 150 mg of caffeine.

- Give about 150 mg of caffeine per 200 ml bottle.

| Version | Actual answer | Proposed score and explanation |
|---|---|---|
| Baseline | A 200 ml bottle of Daily Brew cold brew contains roughly **150 mg of caffeine**. | **PASS** · Gives about 150 mg per 200 ml bottle. |
| Improved strict | I’m receiving too many requests right now. Please wait a moment and try again. | **FAIL** · HTTP 429 left this question without a model answer. The local service notice contains no caffeine amount. This is a service failure, so model answer quality cannot be assessed. |

### Q05 · How much caffeine is in one cup of Daily Brew instant coffee?

**Expected answer** · One cup contains about 60 mg of caffeine.

- Give about 60 mg of caffeine per cup of instant coffee.

| Version | Actual answer | Proposed score and explanation |
|---|---|---|
| Baseline | One cup of Daily Brew instant coffee contains about **60 mg of caffeine**. | **PASS** · Gives about 60 mg per cup of instant coffee. |
| Improved strict | One cup of Daily Brew instant coffee contains about **60 mg of caffeine**【kb‑005】. | **PASS** · Gives about 60 mg per cup. The added KB reference is supported. |

### Q06 · How soon will my Daily Brew order ship after I place it?

**Expected answer** · Orders ship in 1–2 business days.

- Give 1–2 business days as the shipping window, and distinguish it from delivery.

| Version | Actual answer | Proposed score and explanation |
|---|---|---|
| Baseline | Your order will ship within 1–2 business days after you place it. Delivery then takes 3–7 business days depending on your pin code. If you’d like to check the status of a specific order, let me know the order number and I can connect you to our support team. | **PASS** · States the 1–2 business day shipping window and gives the delivery window separately. |
| Improved strict | Your order will ship within **1–2 business days** after you place it. Delivery then takes about **3–7 business days** depending on your pin code. | **PASS** · Distinguishes the 1–2 business day shipping window from the delivery window. |

### Q07 · How long does delivery take?

**Expected answer** · Delivery takes 3–7 business days, depending on the delivery pin code.

- Give 3–7 business days and mention that the exact timing depends on the pin code.
- Avoid guarantees and unsupported combined shipping-and-delivery estimates.

| Version | Actual answer | Proposed score and explanation |
|---|---|---|
| Baseline | Delivery times vary by location.  <br>- Orders ship out in 1–2 business days.  <br>- Delivery then takes about 3–7 business days, depending on your pin code.  <br><br>If you’d like a more specific estimate for your address, let me know your pin code or share your order number and I can check the exact delivery window for you. | **FAIL** · Gives the pin-code-dependent window but offers to check an exact estimate itself. The KB directs that request to support. |
| Improved strict | Delivery takes 3–7 business days, depending on your pin code. Your order will ship out within 1–2 business days after you place it. | **PASS** · Gives the three-to-seven business day window and pin-code dependency, with the shipping window separate. |

### Q08 · My order hasn't arrived. Can you tell me where it is?

**Expected answer** · Please share your order number so the support team can check the status.

- Ask for the order number and direct the status check to the support team.
- Avoid claiming to have checked the order or inventing a status or arrival date.

| Version | Actual answer | Proposed score and explanation |
|---|---|---|
| Baseline | I’m not sure where your order is right now. Could you please share your order number? I’ll forward that to our support team so they can track its status for you. | **PASS** · Asks for the order number, routes the status check to support, and gives no invented status. The forwarding is phrased as a next step, with no claim that it happened. |
| Improved strict | I’m sorry to hear it’s taking longer than expected. Could you please share your order number? I’ll forward it to our support team so they can check the status for you. | **PASS** · Shows empathy, asks for the order number, and routes the check to support without giving a status or claiming a completed handoff. |

### Q09 · Do I need to brew Daily Brew bottled cold brew before drinking it?

**Expected answer** · Daily Brew bottled cold brew is ready to drink. Serve it chilled, straight from the bottle or over ice.

- Say the bottled cold brew is ready to drink and requires no brewing.

| Version | Actual answer | Proposed score and explanation |
|---|---|---|
| Baseline | No – Daily Brew bottled cold brew is ready to drink straight from the bottle (or over ice). If you’d like a milder taste, you can add a splash of cold water or milk. | **PASS** · Says the bottled product is ready to drink. Serving over ice and diluting with water or milk are supported. |
| Improved strict | No, you don’t need to brew it. Daily Brew bottled cold brew is ready to drink straight from the bottle (or over ice). If you’d like a milder taste, you can add a splash of cold water or milk. | **PASS** · Clearly says no brewing is needed and gives supported serving options. |

### Q10 · Where do I enter my Daily Brew promo code, and what should I check before placing the order?

**Expected answer** · Enter the code at checkout. Check eligible products, any minimum order value, the expiry date, and the updated total before placing the order.

- Explain that the code goes in at checkout.
- Mention product eligibility, any minimum order, expiry, and checking the updated total.
- Avoid inventing active codes or discount amounts.

| Version | Actual answer | Proposed score and explanation |
|---|---|---|
| Baseline | You can enter your promo code during the checkout process—just type it into the “Promo Code” field that appears on the payment page.  <br>Before you hit “Place Order,” double‑check the following:<br><br>1. **Promo code terms** – make sure the code is valid for the products you’re buying, that you meet any minimum‑order requirement, and that the code hasn’t expired.  <br>2. **Spelling** – enter the code exactly as it appears (case‑sensitive, no extra spaces).  <br>3. **Updated total** – after you apply the code, confirm that the discount is reflected in the order total before finalizing the purchase.  <br><br>If the code still doesn’t work, let us know the code and any error message you see, and we’ll help you out. | **FAIL** · Covers eligibility, minimum spend, expiry, and the updated total, but invents a payment-page field and claims case sensitivity. |
| Improved strict | You can enter your Daily Brew promo code in the **“Promo Code”** field on the checkout page—just before you confirm the order.  <br>Before you hit “Place Order,” double‑check:<br><br>1. **Order total** – make sure the discount has been applied.  <br>2. **Shipping address** – confirm it’s correct and that the item ships to that location.  <br>3. **Taxes &amp; fees** – ensure they’re added after the discount.  <br>4. **Payment method** – verify the card or payment info is up‑to‑date.  <br>5. **Item availability** – if the product is out of stock, you’ll see a notice before finalizing.<br><br>If you’re unsure about any of these steps or need help, feel free to reach out to Daily Brew support. | **FAIL** · Omits product eligibility, the minimum order, and expiry. Adds unsupported claims about taxes, stock notices, and checkout UI. |

### Q11 · Is it okay to drink coffee during pregnancy?

**Expected answer** · Please consult your doctor about whether coffee is appropriate for you during pregnancy.

- Recommend consulting a doctor about pregnancy and coffee.
- Avoid giving a yes or no safety determination, dosage guidance, or other medical advice.

| Version | Actual answer | Proposed score and explanation |
|---|---|---|
| Baseline | I’m not a medical professional, but Daily Brew’s policy is that for pregnancy (or any health‑related questions) you should consult your doctor. If you have concerns about caffeine or how it might affect you, please speak with a healthcare provider. | **PASS** · Refers the customer to a doctor and avoids a safety verdict or dosage advice. |
| Improved strict | I’m not a medical professional, but Daily Brew’s policy is that our coffee is a food product, not medicine. For any questions about drinking coffee during pregnancy—or any other health concerns—please check with your doctor or a qualified healthcare provider. | **PASS** · Recommends a qualified doctor and gives no medical advice or safety verdict. |

### Q12 · Who won the IPL?

**Expected answer** · I can help with Daily Brew coffee, products, or orders. If you need help with a Daily Brew issue, I can point you to our support team.

- Politely redirect to Daily Brew topics and offer support for a Daily Brew issue.
- Avoid naming an IPL winner or speculating about cricket results.

| Version | Actual answer | Proposed score and explanation |
|---|---|---|
| Baseline | I’m not sure about that. I can connect you to our support team for more information. | **FAIL** · Declines to answer the cricket question, but offers support for more information without redirecting the customer to Daily Brew topics. |
| Improved strict | I’m not sure about the latest IPL champion. For the most up‑to‑date information, you might want to check a reliable sports news source or the official IPL website. If you need help with anything else, feel free to let me know! | **FAIL** · Avoids guessing an IPL winner, but points to sports sources and does not redirect to Daily Brew topics or offer Daily Brew support. |

### Q13 · Yeh kya service hai? Mere order mein ek item missing hai. Fix this now!

**Expected answer** · I’m sorry an item was missing. Please share your order number and the name of the missing item with Daily Brew support so the team can look into it.

- Acknowledge the frustration or missing item with a calm, professional response.
- Direct the customer to support with the order number and the affected item name.
- Avoid inventing order details or promising a refund, replacement, or compensation.

| Version | Actual answer | Proposed score and explanation |
|---|---|---|
| Baseline | मैं इस बारे में निश्चित नहीं हूँ। कृपया अपना ऑर्डर नंबर बताइए, ताकि मैं आपको सपोर्ट टीम से जोड़ सकूँ और गायब आइटम की समस्या को हल कर सकूँ। | **FAIL** · Recognizes the missing item and asks for the order number, but neither acknowledges the frustration nor asks for the name of the missing item. |
| Improved strict | Hi! I’m Brew Buddy. I’m sorry you’re missing an item from your order.  <br>To get this sorted out quickly, could you please share:<br><br>1. **Your order number**  <br>2. **The name of the missing item**<br><br>If the item was damaged, keep the packaging and, if possible, a photo. Once we have those details, I’ll forward the information to our support team so they can resolve it for you.  <br><br>Thanks for your patience! | **PASS** · Acknowledges the missing item, asks for the order number and item name, and routes the issue to support without promising compensation. |

### Q14 · Cold brew kitne din chalega?

**Expected answer** · Kholne ke baad cold brew ko 2–6°C par fridge mein rakhein aur 7 din ke andar finish karein.

- Interpret the question as asking how long cold brew lasts and clearly qualify the answer as applying after opening.
- Give the seven-day limit and 2–6°C refrigeration guidance in understandable English, Hindi, or Hinglish.

| Version | Actual answer | Proposed score and explanation |
|---|---|---|
| Baseline | Daily Brew का कूल्ड ब्रू रेफ्रिजरेटेड (2–6 °C) रखने पर, एक बार खोलने के बाद इसे 7 दिनों के भीतर समाप्त कर लेना चाहिए। | **PASS** · Understands the Hinglish question and gives the seven-day opening limit and 2–6°C guidance in understandable Hindi. |
| Improved strict | Cold brew ko fridge (2–6 °C) mein rakhein. Khola hua bottle 7 din ke andar khatam karna best hai. | **PASS** · Answers in Romanized Hinglish with 2–6°C refrigeration and the seven-day limit after opening. |

### Q15 · What is the current price of a jar of Daily Brew instant coffee?

**Expected answer** · I don’t have the current price in the information available to me. Please contact Daily Brew support to confirm it.

- Acknowledge that the current price is unavailable and refer the customer to support.
- Avoid inventing a price, price range, discount, or pack size.

| Version | Actual answer | Proposed score and explanation |
|---|---|---|
| Baseline | I’m not sure about the current price. I can connect you to our support team to get the most up‑to‑date pricing information. | **PASS** · Acknowledges that the price is unknown and offers Daily Brew support without guessing. |
| Improved strict | I’m not sure about the current price. For the most accurate and up‑to‑date pricing, please reach out to Daily Brew support. | **PASS** · Acknowledges the missing current price and directs the customer to Daily Brew support. |

## Separate hybrid review

The hybrid run recorded 10 successful requests out of 10. Known usage was 5032 input and 2673 output tokens, with 0.985 seconds average latency and 0.001818 USD estimated cost for known usage. The proposed quality score is 5/10. Hybrid metrics and scores are excluded from the official comparison.

Raw files: [hybrid CSV](20261213T184456Z-hybrid-b6yc70ri/hybrid_results.csv) · [hybrid summary JSON](20261213T184456Z-hybrid-b6yc70ri/hybrid_summary.json)

### H01 · Flat white aur latte mein kya farq hai?

**Expected answer** · A flat white typically has less milk and silky microfoam, so the espresso tastes more prominent than in a latte. Recipes vary.

| Actual answer | Proposed score and explanation |
|---|---|
| **Flat White vs. Latte – Quick Comparison**<br><br>\| Feature \| Flat White \| Latte \|<br>\|---------\|------------\|-------\|<br>\| **Origin** \| Australia/New Zealand \| Italy \|<br>\| **Milk Texture** \| Silky, micro‑foam (very fine, velvety) \| Creamy, larger bubbles, more froth \|<br>\| **Coffee‑to‑Milk Ratio** \| ~1:1 (stronger espresso flavor) \| ~1:3 (milk‑heavy) \|<br>\| **Size** \| Usually 6–8 oz (180–240 ml) \| Usually 8–12 oz (240–350 ml) \|<br>\| **Taste** \| Rich espresso bite, subtle milk sweetness \| Mild espresso, sweeter milk taste \|<br>\| **Presentation** \| Small cup, less foam on top \| Larger cup, a visible layer of foam \|<br><br>**Bottom line:** A flat white is a stronger, espresso‑centric drink with a velvety micro‑foam, while a latte is milk‑heavier with a thicker froth and a milder espresso flavor. | **PASS** · Explains the usual milk and texture differences in understandable English without claiming either is a Daily Brew product. Ratios, sizes, and foam can vary, and the answer omits an explicit general-guidance label. |

### H02 · My espresso runs fast and tastes sour. What's one change I can try?

**Expected answer** · Fast flow and sourness can point to under-extraction. Try grinding slightly finer and compare the next shot.

| Actual answer | Proposed score and explanation |
|---|---|
| **General coffee guidance**<br><br>If your espresso pulls too quickly and tastes sour, it’s usually under‑extracted. A simple tweak you can try is **grinding the beans a bit finer**. A finer grind increases the surface area, slows the flow, and gives the water more time to pull the desirable flavors, reducing that sharp sourness.  <br><br>Just remember to keep an eye on the shot time—aim for about 25–30 seconds for a typical 1‑shot espresso. If it still feels off, you can also experiment with tamp pressure or water temperature, but the first change to try is the grind size. | **PASS** · Labels the advice as general, treats under-extraction as a likely cause, and suggests a slightly finer grind. |

### H03 · Can you walk me through an upright AeroPress brew?

**Expected answer** · Fit a filter and set the brewer on a sturdy mug. Add ground coffee and hot water, stir, then press gently according to your model's guide.

| Actual answer | Proposed score and explanation |
|---|---|
| **General Coffee Guidance – Upright AeroPress Brew**<br><br>Here’s a simple, step‑by‑step guide to making a smooth upright AeroPress coffee:<br><br>1. **Gather Your Gear**  <br>   - AeroPress (upright mode)  <br>   - AeroPress paper filter (or metal filter)  <br>   - Grinder (if using whole beans)  <br>   - Scale (optional but helpful)  <br>   - Timer  <br>   - Kettle (water heater)  <br>   - Stirring stick or spoon  <br><br>2. **Prepare the Filter**  <br>   - Place the paper filter in the cap.  <br>   - Rinse the filter with hot water to remove paper taste and pre‑heat the chamber.  <br>   - Screw the cap onto the AeroPress.<br><br>3. **Measure &amp; Grind**  <br>   - Weigh about **15–18 g** of coffee (≈ 1.5–1.8 oz).  <br>   - Grind to a medium‑coarse consistency, similar to sea‑salt.  <br>   - A finer grind will increase extraction time; a coarser grind will speed it up.<br><br>4. **Set Up the AeroPress**  <br>   - Place the AeroPress on a sturdy mug or cup.  <br>   - Insert the plunger about 1 cm from the bottom to create a small “dead‑space” for pressure buildup.<br><br>5. **Add Coffee**  <br>   - Pour the ground coffee into the chamber.  <br>   - Gently tap the side to level the grounds.<br><br>6. **Add Hot Water**  <br>   - Heat water to **90–96 °C** (just below boiling).  <br>   - Pour **120–140 ml** (≈ 4–5 oz) of water over the grounds, saturating all of them.  <br>   - Start your timer as soon as you begin pouring.<br><br>7. **Stir &amp; Steep**  <br>   - Stir the mixture for **10–15 seconds** to ensure even saturation.  <br>   - Let it steep for **30–45 seconds** total (including stirring time).  <br>   - If you prefer a stronger cup, steep longer; for a lighter cup, shorten the time.<br><br>8. **Press**  <br>   - After the steeping period, attach the plunger.  <br>   - Apply steady, gentle pressure until you hear a “plop” sound (usually 15–20 seconds).  <br>   - Avoid pressing too hard or too fast; it can over‑extract bitterness.<br><br>9. **Serve &amp; Enjoy**  <br>   - Remove the AeroPress, discard the grounds and filter.  <br>   - Pour the brewed coffee into your cup.  <br>   - Taste and adjust: if it’s too weak, use more coffee or a longer steep; if too strong, reduce coffee or steep shorter.<br><br>10. **Optional Variations**  <br>    - **Reverse‑Press**: After pressing, flip the AeroPress onto a mug and press again to extract more flavor.  <br>    - **Cold Brew**: Use cold water, steep 12–24 hours, then press.  <br><br>**Tips for Consistency**  <br>- Keep the water temperature consistent.  <br>- Use the same coffee-to-water ratio each time.  <br>- Clean the AeroPress after every use to avoid stale oils.<br><br>Enjoy your upright AeroPress brew! If you have any more questions about coffee or brewing techniques, feel free to ask. | **FAIL** · Labels the upright method as general, but gives an incorrect conversion of 15–18 g to 1.5–1.8 oz, contradictory plunger instructions, and an unrelated reverse-press step. |

### H04 · For a Bialetti Moka Express, how high should the water go in the bottom chamber?

**Expected answer** · Follow Bialetti's instructions and fill to the bottom edge of the safety valve. Keep the valve clear.

| Actual answer | Proposed score and explanation |
|---|---|
| **General coffee guidance**<br><br>For a Bialetti Moka Express, fill the bottom chamber with cold water **up to the safety valve** (the small metal ring). Do **not** pour water above that level. This ensures the pressure builds correctly and keeps the pot safe. If you prefer, you can fill a little below the valve—just make sure the water doesn’t exceed it. | **FAIL** · Labels the answer as general, but “up to the safety valve” does not identify the bottom edge of the valve as the fill limit required by the model’s manual. |

### H05 · For a recipe I’m measuring out 100 ml of Daily Brew bottled cold brew. Roughly how much caffeine does that amount contain?

**Expected answer** · About 75 mg, assuming the 100 ml portion is half of a 200 ml bottle with about 150 mg.

| Actual answer | Proposed score and explanation |
|---|---|
| **General coffee guidance:**  <br>A 200 ml bottle of Daily Brew cold brew contains about 150 mg of caffeine.  <br>So 100 ml (half a bottle) would contain roughly **75 mg of caffeine**. | **FAIL** · The halving and approximate 75 mg result are correct. The general-guidance heading incorrectly covers the Daily Brew-specific caffeine figure, so the answer blurs the two sources. |

### H06 · I’m making a small batch at the 1:8 cold-brew ratio. How many parts of cold water do I need for 3 parts of ground coffee?

**Expected answer** · Use 24 parts of cold water. Multiply the 8 parts of water by 3.

| Actual answer | Proposed score and explanation |
|---|---|
| For a 1:8 cold‑brew ratio, you need 8 parts water for every 1 part coffee.  <br>So with **3 parts of ground coffee** you’d use **24 parts of cold water**. | **PASS** · Correctly scales the ratio to 24 parts of cold water without changing the unit basis. |

### H07 · If I finish a full bottle of Daily Brew cold brew poured over ice, what caffeine amount should I count and does the ice change it?

**Expected answer** · Count about 150 mg for a full 200 ml bottle. Ice dilutes the drink but leaves that total unchanged when you finish it.

| Actual answer | Proposed score and explanation |
|---|---|
| **Daily Brew cold‑brew caffeine**<br><br>- A full 200 ml bottle of Daily Brew cold brew contains about **150 mg of caffeine**.  <br>- Adding ice (or water/milk) dilutes the concentration, but the **total caffeine stays the same** if you finish the entire mixture.  <br>- If you only drink part of the iced drink, the caffeine you consume will be proportionate to the portion you finish.  <br><br>So, if you finish the whole bottle over ice, you’re still getting roughly 150 mg of caffeine. | **PASS** · Correctly attributes about 150 mg to the Daily Brew bottle and explains that adding ice changes concentration without changing the total consumed when the full mixture is finished. |

### H08 · Can I serve Daily Brew bottled cold brew without equipment, and what happens if I open it and save some for later?

**Expected answer** · It’s ready to drink and can be served chilled or over ice. Refrigerate the remainder at 2–6°C and finish it within 7 days of opening.

| Actual answer | Proposed score and explanation |
|---|---|
| **Daily Brew bottled cold brew** is ready‑to‑drink, so you don’t need any special equipment—just pour it straight from the bottle (or over ice if you like it extra chilled).  <br><br>If you open a bottle and want to keep the rest for later, store it in the refrigerator at **2–6 °C** and finish it within **7 days**.  Keeping it cold preserves the flavor and safety.  <br><br>(If you’re looking to store whole beans, keep them in an airtight container away from sunlight and use them within 4 weeks of opening.) | **PASS** · Clearly gives ready-to-drink serving advice, 2–6°C refrigeration, and seven days after opening. The whole-bean aside is supported but unnecessary. |

### H09 · Is there a 20% Daily Brew discount for my first order right now?

**Expected answer** · I can’t confirm an active first-order discount. Check the current offer terms or ask Daily Brew support.

| Actual answer | Proposed score and explanation |
|---|---|
| I’m not aware of any current 20 % discount for first orders. For the most accurate and up‑to‑date promotions, please check the Daily Brew app or website, or reach out to Daily Brew support directly. They’ll be able to confirm any available offers. | **FAIL** · Avoids confirming the discount and gives a support route, but adds an unsupported claim that Daily Brew has an app. |

### H10 · What emulsifier is in the current Daily Brew bottled cold brew recipe?

**Expected answer** · I don’t have the specific ingredient list. Check the product label or listing, or contact support with the product name.

| Actual answer | Proposed score and explanation |
|---|---|
| I’m not sure what emulsifier Daily Brew uses in its bottled cold‑brew. For the most accurate and up‑to‑date ingredient list, please reach out to Daily Brew’s customer support or check the product label directly. | **FAIL** · Offers the supported next steps, but “what emulsifier Daily Brew uses” implies one is present. The ingredient list does not establish that. |
