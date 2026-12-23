"use client";

import { useCallback, useId, useRef, useState } from "react";
import { LOCALE_TAGS, text, type Locale } from "@/lib/i18n";
import { BAYS, BayArt, type Bay } from "./bay-art";
import { CLIMATES, household, KIT, type Climate, type Supply } from "./kit-plan";
import styles from "./survival-kit.module.css";

type Section = "grain" | "greens" | "meat" | "water" | "cloth" | "shelter" | "link" | "ai" | "calculator" | "delivery";

/**
 * 0016 — the home page of a made-up company: the TagWorks AI Survival Kit, a container that
 * feeds, waters, clothes and shelters a household. Nothing here is for sale, so the page
 * takes no orders, email addresses or payments.
 */
export function SurvivalKit({ locale, still = false }: { locale: Locale; /** The gallery still: the first screen only, nothing clickable. */ still?: boolean }) {
  const tx = useCallback((english: string, korean: string) => text(locale, english, korean), [locale]);
  const root = useRef<HTMLDivElement>(null);
  const number = new Intl.NumberFormat(LOCALE_TAGS[locale], { maximumFractionDigits: 1 });

  // Scroll this page's own box, not the lab page around it.
  const go = (section: Section) => {
    const box = root.current;
    const target = box?.querySelector<HTMLElement>(`[data-section="${section}"]`);
    if (!box || !target) return;
    const top = box.scrollTop + target.getBoundingClientRect().top - box.getBoundingClientRect().top - 72;
    box.scrollTo({ top, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    target.focus({ preventScroll: true });
  };

  const names: Record<Bay, string> = {
    grain: tx("Grain", "곡물"), greens: tx("Vegetables", "채소"), meat: tx("Cultured meat", "배양육"), water: tx("Water", "물"),
    cloth: tx("Clothes", "옷"), shelter: tx("Room and power", "방과 전기"), link: tx("Neighbour radio", "이웃 통신"), ai: tx("Kit AI", "키트 AI"),
  };

  const hero = (
    <header className={styles.hero}>
      <div className={styles.heroText}>
        <h2 className={styles.title}>{tx("The house that keeps running when everything outside stops", "바깥이 멈춰도 계속 돌아가는 집")}</h2>
        <div>
          <p className={styles.lead}>
            {tx(
              "The TagWorks AI Survival Kit grows grain, vegetables and meat, makes its own water, prints clothes and talks to the kit next door. It all fits in one 6-metre container, run by one AI.",
              "TagWorks AI 생존키트는 곡물과 채소, 고기를 직접 만들고, 공기에서 물을 얻고, 옷을 프린트하고, 옆집 키트와 통신해요. 이 모든 게 6m 컨테이너 하나에 들어 있고, AI 하나가 돌봐요.",
            )}
          </p>
          <p className={styles.first}>{tx("First deliveries from 2029", "첫 납품은 2029년부터")}</p>
          {still ? null : (
            <button type="button" className={styles.primary} onClick={() => go("calculator")}>{tx("See how long it would last you", "우리 집은 얼마나 버틸까?")}</button>
          )}
        </div>
      </div>
      <div className={styles.crate}>
        <ul className={styles.bays}>
          {BAYS.map((bay) => (
            <li key={bay}>
              {still
                ? <span className={styles.bay}><BayArt bay={bay} /><span className={styles.bayName}>{names[bay]}</span></span>
                : <button type="button" className={styles.bay} onClick={() => go(bay)}><BayArt bay={bay} /><span className={styles.bayName}>{names[bay]}</span></button>}
            </li>
          ))}
        </ul>
      </div>
    </header>
  );

  if (still) return <div className={`${styles.page} ${styles.still}`}>{hero}</div>;

  const kg = (value: number) => tx("{n} kg a day", "하루 {n}kg").replace("{n}", number.format(value));
  const food: { bay: "grain" | "greens" | "meat"; body: string; specs: [string, string][] }[] = [
    {
      bay: "grain",
      body: tx(
        "Dwarf wheat, rice and buckwheat grow on three stacked trays under LED light. Sowing is staggered so one tray ripens about every 20 days, and the same compartment threshes and mills it.",
        "키 작은 밀과 벼, 메밀을 LED 아래 3단 선반에서 길러요. 심는 날을 엇갈려서 20일마다 한 단씩 익고, 탈곡과 제분까지 같은 칸에서 끝나요.",
      ),
      specs: [[tx("Harvest", "수확량"), kg(KIT.grainKg)], [tx("Seed to harvest", "파종부터 수확까지"), tx("60 days", "60일")], [tx("Packed reserve", "기본 비축"), tx("{n} kg of dry grain", "마른 곡물 {n}kg").replace("{n}", number.format(KIT.reserveKg))]],
    },
    {
      bay: "greens",
      body: tx(
        "Lettuce, spinach, tomatoes and beans grow without soil, their roots hanging in nutrient mist. Cameras check every leaf twice a day, so the AI can treat a sick plant before it spreads.",
        "상추, 시금치, 토마토, 콩을 흙 없이 길러요. 공중에 늘어뜨린 뿌리에 양분 안개를 뿌려요. 카메라가 하루 두 번 잎을 살펴서, 병이 번지기 전에 AI가 먼저 손써요.",
      ),
      specs: [[tx("Harvest", "수확량"), kg(KIT.greensKg)], [tx("Seed to harvest", "파종부터 수확까지"), tx("28 days for leaves, 70 for tomatoes", "잎채소 28일, 토마토 70일")], [tx("Seeds included", "포함된 씨앗"), tx("14 kinds, saved again each season", "14종, 철마다 다시 받아 씀")]],
    },
    {
      bay: "meat",
      body: tx(
        "Chicken, beef and fish grow from starter cells in a sealed tank, with no animals. The cells feed on sugars and amino acids made from the straw, bran and beans the other two compartments leave behind.",
        "닭고기, 소고기, 생선을 밀폐 탱크 안에서 세포로 길러요. 동물은 없어요. 세포의 먹이는 곡물 칸과 채소 칸에서 남은 짚, 겨, 콩으로 만든 당과 아미노산이에요.",
      ),
      specs: [[tx("Harvest", "수확량"), kg(KIT.meatKg)], [tx("One batch", "한 번 배양"), tx("21 days", "21일")], [tx("Starter cells", "종자 세포"), tx("Frozen, good for 10 years", "냉동 보관, 10년 사용")]],
    },
  ];

  const waterSteps: [string, string][] = [
    [tx("Collect", "모으기"), tx("Cooled coils pull moisture out of the air, and the roof catches rain and dew.", "차가운 관이 공기 속 수분을 물방울로 바꾸고, 지붕은 비와 이슬을 받아요.")],
    [tx("Clean", "거르기"), tx("Sand, carbon and a fine membrane take out dust, metals and salt.", "모래와 활성탄, 촘촘한 막이 먼지와 중금속, 염분을 걸러요.")],
    [tx("Make safe", "살균하기"), tx("Ultraviolet light kills germs, then minerals go back in for taste.", "자외선으로 균을 없앤 다음, 물맛을 위해 미네랄을 다시 넣어요.")],
    [tx("Use again", "다시 쓰기"), tx("Water from the shower and sink comes back through the same filters. 80% is used again.", "샤워와 설거지에 쓴 물도 같은 필터로 돌아와요. 80%를 다시 써요.")],
  ];
  const climateNames: Record<Climate, string> = { humid: tx("Humid coast", "습한 해안"), mild: tx("Mild", "온화한 지역"), dry: tx("Dry inland", "건조한 내륙") };

  const messages: [string, string][] = [
    [tx("Kit 014, 2 km east", "014호 키트, 동쪽 2km"), tx("We have 4 kg of flour left over. Anyone got tomato seedlings?", "밀가루 4kg 남아요. 토마토 모종 있는 집 있나요?")],
    [tx("Kit 009, 5 km north", "009호 키트, 북쪽 5km"), tx("Six seedlings ready. I can walk over on Thursday.", "모종 여섯 개 있어요. 목요일에 걸어서 갈게요.")],
    [tx("Kit 022, 11 km west", "022호 키트, 서쪽 11km"), tx("Storm heading your way, about two hours out. Fold your panels.", "폭풍이 그쪽으로 가요. 두 시간쯤 뒤예요. 패널을 접으세요.")],
  ];

  return (
    <div ref={root} className={styles.page} role="region" aria-label={tx("TagWorks AI Survival Kit, a made-up company's home page", "가상 회사 TagWorks AI 생존키트의 홈페이지")} tabIndex={0}>
      <div className={styles.bar}>
        <strong className={styles.brand}>{tx("TagWorks AI Survival Kit", "TagWorks AI 생존키트")}</strong>
        <nav className={styles.nav} aria-label={tx("Survival kit sections", "생존키트 메뉴")}>
          <button type="button" onClick={() => go("grain")}>{tx("Food", "먹거리")}</button>
          <button type="button" onClick={() => go("water")}>{names.water}</button>
          <button type="button" onClick={() => go("cloth")}>{names.cloth}</button>
          <button type="button" onClick={() => go("shelter")}>{tx("Shelter", "집")}</button>
          <button type="button" onClick={() => go("link")}>{tx("Radio", "통신")}</button>
          <button type="button" onClick={() => go("delivery")}>{tx("Delivery", "납품")}</button>
        </nav>
        <span className={styles.madeUp}>{tx("A made-up brand", "가상 브랜드")}</span>
      </div>

      {hero}

      <section className={styles.section}>
        <h3 className={styles.heading}>{tx("Bread, vegetables and meat from three compartments", "밥과 채소, 고기가 세 칸에서 나와요")}</h3>
        <div className={styles.foods}>
          {food.map((item) => (
            <article key={item.bay} data-section={item.bay} tabIndex={-1} className={styles.food}>
              <BayArt bay={item.bay} />
              <h4>{names[item.bay]}</h4>
              <p>{item.body}</p>
              <Specs rows={item.specs} />
            </article>
          ))}
        </div>
      </section>

      <section className={styles.water} data-section="water" tabIndex={-1}>
        <div className={styles.inner}>
          <h3 className={styles.heading}>{tx("Drinking water out of the air around you", "주변 공기가 마실 물이 돼요")}</h3>
          <ol className={styles.steps}>
            {waterSteps.map(([name, body]) => <li key={name}><strong>{name}</strong><p>{body}</p></li>)}
          </ol>
          <dl className={styles.climates}>
            {CLIMATES.map((key) => (
              <div key={key}>
                <dt>{climateNames[key]}</dt>
                <dd>{tx("{n} L a day", "하루 {n}L").replace("{n}", number.format(KIT.waterL[key]))}</dd>
                <span className={styles.climateBar} style={{ width: `${(KIT.waterL[key] / KIT.waterL.humid) * 100}%` }} aria-hidden="true" />
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className={`${styles.section} ${styles.pair}`} data-section="cloth" tabIndex={-1}>
        <div className={styles.big}><BayArt bay="cloth" /></div>
        <div>
          <h3 className={styles.heading}>{tx("Printed clothes, made to last thirty years", "30년 입는 옷을 프린트해요")}</h3>
          <p className={styles.body}>
            {tx(
              "A quick body scan, and the printer knits the garment in one piece with no seams to split. The semi-permanent fibre stands up to daily wear. When a child outgrows a coat, put it back in: the kit melts it down and prints the next size.",
              "몸을 스캔하면 프린터가 솔기 없이 한 벌을 통째로 짜요. 날마다 입어도 좀처럼 해지지 않는 반영구 섬유예요. 아이가 자라 외투가 작아지면 다시 넣으세요. 녹여서 다음 치수로 새로 찍어 줘요.",
            )}
          </p>
          <Specs rows={[
            [tx("T-shirt", "티셔츠"), tx("40 minutes", "40분")],
            [tx("Winter coat", "겨울 외투"), tx("5 hours", "5시간")],
            [tx("Fibre included", "포함된 섬유"), tx("40 kg, 97% recovered each time", "40kg, 녹일 때마다 97% 회수")],
          ]} />
        </div>
      </section>

      <section className={`${styles.section} ${styles.pair} ${styles.flip}`} data-section="shelter" tabIndex={-1}>
        <div className={styles.big}><BayArt bay="shelter" /></div>
        <div>
          <h3 className={styles.heading}>{tx("Fold out the walls and you have a warm room", "벽을 펼치면 따뜻한 방이 생겨요")}</h3>
          <p className={styles.body}>
            {tx(
              "Both long sides of the container open into an insulated room for a family. Solar panels on the roof and walls run the kit and charge a battery that covers three days without sun.",
              "컨테이너의 긴 벽 양쪽이 펼쳐져 단열이 되는 가족 방이 돼요. 지붕과 벽의 태양광 패널이 키트를 돌리고, 남은 전기는 배터리에 모아요. 해가 없어도 사흘을 버텨요.",
            )}
          </p>
          <Specs rows={[
            [tx("Room when open", "펼친 방 넓이"), tx("24 m²", "24m²")],
            [tx("Stays at 20 °C when it is", "실내 20°C를 지키는 바깥 기온"), tx("−25 to 45 °C outside", "영하 25°C ~ 영상 45°C")],
            [tx("Setting up", "설치"), tx("Two people, one day", "두 사람이 하루면 끝")],
          ]} />
        </div>
      </section>

      <section className={styles.radio} data-section="link" tabIndex={-1}>
        <div className={`${styles.inner} ${styles.pair}`}>
          <div>
            <h3 className={styles.heading}>{tx("No phone network needed to reach the neighbours", "통신망이 끊겨도 이웃과는 이어져요")}</h3>
            <p className={styles.body}>
              {tx(
                "Kits talk to each other on their own reserved frequency. Each one passes messages along to the next, so a village of kits reaches much further than any single antenna. They share weather warnings and lists of what each home can spare.",
                "키트끼리는 전용 주파수로 통신해요. 키트마다 받은 메시지를 다음 키트로 넘겨줘서, 안테나 하나보다 훨씬 멀리까지 닿아요. 날씨 경보와 집집마다 남는 물건 목록도 함께 나눠요.",
              )}
            </p>
            <Specs rows={[
              [tx("Kit to kit", "키트 사이 거리"), tx("12 km in the open, 3 km in town", "트인 곳 12km, 도심 3km")],
              [tx("Carries", "주고받는 것"), tx("Text, voice and stock lists", "문자, 음성, 재고 목록")],
              [tx("Privacy", "보안"), tx("Encrypted between homes", "집과 집 사이 암호화")],
            ]} />
          </div>
          <ul className={styles.messages} aria-label={tx("Example messages", "메시지 예시")}>
            {messages.map(([from, body]) => <li key={from}><strong>{from}</strong><p>{body}</p></li>)}
          </ul>
        </div>
      </section>

      <section className={`${styles.section} ${styles.pair}`} data-section="ai" tabIndex={-1}>
        <div className={styles.big}><BayArt bay="ai" /></div>
        <div>
          <h3 className={styles.heading}>{tx("The AI that looks after it all lives in the box", "모든 걸 돌보는 AI가 키트 안에 있어요")}</h3>
          <p className={styles.body}>
            {tx(
              "It decides when to sow, how much water to hold back before a dry week, and which part to replace before it fails. It runs without the internet, and nothing about your home leaves the kit unless you send it. Every decision comes with its reason, and you can overrule any of them.",
              "언제 심을지, 가뭄이 오기 전에 물을 얼마나 아껴 둘지, 고장 나기 전에 어떤 부품을 바꿀지 정해요. 인터넷 없이 돌아가고, 직접 보내지 않는 한 우리 집 정보는 키트 밖으로 나가지 않아요. 결정마다 이유를 알려 주고, 언제든 사람이 바꿀 수 있어요.",
            )}
          </p>
        </div>
      </section>

      <Calculator tx={tx} format={(value) => number.format(value)} climateNames={climateNames} />

      <section className={styles.section} data-section="delivery" tabIndex={-1}>
        <h3 className={styles.heading}>{tx("The first kits can be delivered from 2029", "첫 납품은 2029년부터 가능해요")}</h3>
        <ol className={styles.dates}>
          <li><strong>2027</strong><p>{tx("Each compartment is tested on its own for a full year of harvests.", "칸마다 따로, 일 년 치 수확을 하며 시험해요.")}</p></li>
          <li><strong>2028</strong><p>{tx("Volunteer households live from complete kits for twelve months.", "자원한 가정이 완성된 키트만으로 열두 달을 살아 봐요.")}</p></li>
          <li className={styles.now}><strong>2029</strong><p>{tx("First deliveries. Homes in places cut off by weather or distance come first.", "첫 납품을 시작해요. 날씨나 거리 때문에 고립되기 쉬운 지역의 집부터 보내요.")}</p></li>
        </ol>
        <p className={styles.fine}>
          {tx(
            "The TagWorks AI Survival Kit is a made-up product for TagWorks Web Design Lab. It isn't for sale, no orders are taken, and the figures and dates are part of the story. Don't use them to plan for a real emergency.",
            "TagWorks AI 생존키트는 TagWorks 웹디자인 랩을 위해 만든 가상 제품이에요. 판매하거나 주문을 받지 않고, 수치와 일정도 이야기의 일부예요. 실제 재난 대비에는 쓰지 마세요.",
          )}
        </p>
      </section>
    </div>
  );
}

function Specs({ rows }: { rows: [string, string][] }) {
  return <dl className={styles.specs}>{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>;
}

function Calculator({ tx, format, climateNames }: {
  tx: (english: string, korean: string) => string;
  format: (value: number) => string;
  climateNames: Record<Climate, string>;
}) {
  const id = useId();
  const [people, setPeople] = useState(4);
  const [climate, setClimate] = useState<Climate>("mild");
  const [kits, setKits] = useState(1);
  const result = household(people, climate, kits);
  const forever = result.days === Infinity;
  const first = result.food.days <= result.water.days ? "food" : "water";

  const headline = forever
    ? tx("As long as the kit runs", "키트가 돌아가는 한 계속")
    : tx("{n} days", "{n}일").replace("{n}", format(result.days));
  const reason = forever
    ? tx("It makes as much food and water as you use, so the reserves stay full.", "쓰는 만큼 먹거리와 물이 만들어져서 비축분이 줄지 않아요.")
    : first === "food"
      ? tx("Food runs out first. Link another kit, or share this one between fewer people.", "먹거리가 먼저 떨어져요. 키트를 하나 더 잇거나, 함께 쓰는 사람을 줄여 보세요.")
      : tx("Water runs out first. Link another kit, or move somewhere with damper air.", "물이 먼저 떨어져요. 키트를 하나 더 잇거나, 더 습한 곳을 골라 보세요.");

  const row = (name: string, item: Supply, unit: string) => {
    const share = Math.min(1, item.made / item.used);
    return (
      <div className={styles.balance}>
        <span className={styles.balanceName}>{name}</span>
        <span className={styles.track} aria-hidden="true"><span className={share < 1 ? styles.short : ""} style={{ width: `${share * 100}%` }} /></span>
        <span className={styles.balanceText}>
          {tx("Makes {a}, uses {b} {unit} a day", "하루 {a} 만들고 {b} 써요 ({unit})").replace("{a}", format(Math.round(item.made))).replace("{b}", format(Math.round(item.used))).replace("{unit}", unit)}
        </span>
      </div>
    );
  };

  return (
    <section className={styles.calculator} data-section="calculator" tabIndex={-1}>
      <div className={`${styles.inner} ${styles.pair}`}>
        <div>
          <h3 className={styles.heading}>{tx("How long would it last you?", "우리 집은 얼마나 버틸까?")}</h3>
          <div className={styles.field}>
            <label htmlFor={`${id}-people`}>{tx("People at home", "사람 수")}</label>
            <output htmlFor={`${id}-people`}>{format(people)}</output>
            <input id={`${id}-people`} type="range" min={1} max={12} value={people} onChange={(event) => setPeople(Number(event.target.value))} />
          </div>
          <fieldset className={styles.choices}>
            <legend>{tx("Where you live", "사는 곳")}</legend>
            {CLIMATES.map((key) => (
              <label key={key}><input type="radio" name={`${id}-climate`} checked={climate === key} onChange={() => setClimate(key)} /><span>{climateNames[key]}</span></label>
            ))}
          </fieldset>
          <fieldset className={styles.choices}>
            <legend>{tx("Kits linked together", "이어 쓰는 키트")}</legend>
            {[1, 2, 3].map((count) => (
              <label key={count}><input type="radio" name={`${id}-kits`} checked={kits === count} onChange={() => setKits(count)} /><span>{format(count)}</span></label>
            ))}
          </fieldset>
        </div>
        <div className={styles.result}>
          <div aria-live="polite">
            <p className={styles.days}>{headline}</p>
            <p className={styles.reason}>{reason}</p>
          </div>
          {row(tx("Food", "먹거리"), result.food, "kcal")}
          {row(tx("Water", "물"), result.water, "L")}
        </div>
      </div>
    </section>
  );
}
