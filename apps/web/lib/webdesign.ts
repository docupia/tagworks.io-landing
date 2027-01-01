/**
 * Web design experiments (/webdesign/0001, /webdesign/0002 …).
 *
 * Each experiment is a moving page drawn as a pure function of time: the scene gets
 * `t` (seconds) and returns the same picture for the same `t`. The browser plays it
 * on a clock, and a recorder (Remotion, Playwright…) can step it frame by frame with
 * `?t=` or `window.webdesign.seek(seconds)`, so the page doubles as video material.
 *
 * Scenes are drawn on a fixed 1920×1080 stage and scaled to fit.
 */
export type Webdesign = {
  /** Four digits, also the address: /webdesign/0001 */
  id: string;
  /** English and Korean, like works and posts. */
  title: [english: string, korean: string];
  summary: [english: string, korean: string];
  /** Day it was made, YYYY-MM-DD. */
  made: string;
  /** Length of one loop in seconds. */
  duration: number;
  /** Moment shown still when the visitor prefers reduced motion. */
  poster: number;
  /** Plays a demo until the visitor takes over with mouse, touch or keys. */
  interactive?: boolean;
  /** How to play, shown under an interactive stage. */
  controls?: [english: string, korean: string][];
  /**
   * "overlay": the experiment runs on top of its own page instead of on a stage; the page
   * shows `article` (the stage scene is then only the still used in the galleries).
   * "canvas": the whole window is the experiment, header included; `article` floats over it.
   * "desktop": an app that fills the window under the header; the page and `article` follow below.
   */
  layout?: "stage" | "overlay" | "canvas" | "desktop";
  article?: { heading: [english: string, korean: string]; paragraphs: [english: string, korean: string][] }[];
};

export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

export const WEBDESIGNS: Webdesign[] = [
  {
    id: "0001",
    title: ["Tags gather into a page", "태그가 모여 페이지가 된다"],
    summary: [
      "Scattered tags fly together into a headline, then settle into cards on a screen that grows from one column to three.",
      "흩어진 태그가 모여 제목이 되고, 카드로 들어가 1열에서 3열로 넓어지는 화면에 자리 잡습니다.",
    ],
    made: "2026-12-17",
    duration: 13,
    poster: 10,
  },
  {
    id: "0002",
    title: ["Toon tag: walk, run, jump", "만화 캐릭터 태기: 걷고, 달리고, 뛰고"],
    summary: [
      "A comic-book playground. A tag-shaped character follows your mouse, walking when it's close and running when it's far, jumps on a click and falls with gravity. Walls, hard landings, # blocks and the spring set off comic effects.",
      "만화책 같은 놀이터. 태그 모양 캐릭터 태기가 마우스를 따라 가까우면 걷고 멀면 달리며, 클릭하면 점프하고 중력으로 떨어져요. 벽, 세게 떨어지기, # 블록, 스프링에 부딪히면 만화 효과가 터져요.",
    ],
    made: "2026-12-18",
    duration: 16,
    poster: 10.2,
    interactive: true,
    controls: [
      ["Point the mouse: the character walks toward it, and runs when it's far away", "마우스를 가리키면 그쪽으로 걷고, 멀리 있으면 달려요"],
      ["Point at the left or right edge to run into the wall", "왼쪽이나 오른쪽 끝을 가리키면 벽까지 달려가요"],
      ["Click to jump. Hold for a higher jump, click again in the air for a double jump", "클릭하면 점프. 길게 누르면 더 높이, 공중에서 한 번 더 누르면 2단 점프"],
      ["Keyboard: arrow keys to move, Shift to run, Space to jump", "키보드: 방향키로 이동, Shift로 달리기, 스페이스로 점프"],
      ["Run into a wall, drop from high up, hit a # block from below or land on the spring", "벽에 부딪히기, 높은 데서 떨어지기, # 블록 아래에서 머리 박기, 스프링 밟기"],
    ],
  },  {
    id: "0003",
    title: ["Toon tag under your sky", "내 하늘 아래의 태기"],
    summary: [
      "The 0002 playground with live weather: the sky follows the weather where you are, with sun, clouds, rain or snow, and clouds that drift with the wind. Your city shows at the bottom right.",
      "0002 놀이터에 실시간 날씨를 더했어요. 지금 접속한 곳의 날씨에 맞춰 해, 구름, 비, 눈이 하늘에 나타나고, 바람이 불면 구름이 흘러가요. 기준 도시는 오른쪽 아래에 보여요.",
    ],
    made: "2026-12-18",
    duration: 16,
    poster: 10.2,
    interactive: true,
    controls: [
      ["The sky follows the weather where you are: sun when it's clear, clouds, rain or snow, and clouds drift faster in the wind. It updates about once an hour.", "하늘이 지금 있는 곳의 날씨를 따라가요. 맑으면 해, 흐리면 구름, 비나 눈이 오면 비와 눈, 바람이 세면 구름이 빨리 흘러가요. 한 시간에 한 번쯤 새로 받아요."],
      ["Your city is estimated from your connection (IP address) and shown at the bottom right. Nothing is stored.", "도시는 접속 정보(IP 주소)로 추정해 오른쪽 아래에 보여 줘요. 따로 저장하지 않아요."],
      ["Try any sky: add ?weather=rain (or clear, partly, cloudy, fog, snow, storm), &wind=40 and &night=1 to the address.", "다른 날씨도 볼 수 있어요. 주소에 ?weather=rain(또는 clear, partly, cloudy, fog, snow, storm), &wind=40, &night=1을 붙여 보세요."],
      ["The character plays exactly like 0002: point to walk or run, click to jump.", "캐릭터 조작은 0002와 같아요. 마우스로 걷고 달리고, 클릭하면 점프해요."],
    ],
  },  {
    id: "0004",
    title: ["Work alone: a to-do mini-game", "나홀로 일해: 할 일 미니게임"],
    summary: [
      "A to-do list as an office mini-game. Hand a task in at the window and a courier piles it on the desk. Click a paper to put it on the board, rub the board clean to finish it, then throw it in the bin.",
      "할 일 관리를 사무실 미니게임으로. 창구에 할 일을 접수하면 동료가 책상에 서류를 쌓아 줘요. 서류를 누르면 보드에 적히고, 보드를 문질러 다 지우면 끝. 끝난 서류는 쓰레기통에 던져요.",
    ],
    made: "2026-12-18",
    duration: 18,
    poster: 8.6,
    interactive: true,
    controls: [
      ["Type a task at the reception window on the left and press Enter or “Hand it in”. The courier carries it to the desk; keep adding and the papers pile up.", "왼쪽 접수 창구에 할 일을 적고 Enter나 \"접수하기\"를 눌러요. 동료가 책상으로 가져다주고, 계속 넣으면 서류가 산더미처럼 쌓여요."],
      ["Click a paper on the desk: the task goes up on the board behind the worker.", "책상 위 서류를 누르면 그 일이 주인공 뒤 보드에 적혀요."],
      ["Keep clicking the board to rub it out. Longer tasks take more rubs; when it's clean, the task is done.", "보드를 계속 누르면 조금씩 지워져요. 긴 일일수록 더 많이 문질러야 하고, 다 지우면 완료예요."],
      ["Drag a done paper (green, with a tick) into the bin on the right.", "끝난 서류(초록색, 체크 표시)를 끌어서 오른쪽 쓰레기통에 넣어요."],
      ["Your list is kept in this browser, so it's still there next time. Keyboard: press Tab after the window to reach the desk.", "목록은 이 브라우저에 저장돼서 다음에 와도 그대로예요. 키보드는 창구 다음에 Tab을 누르면 책상 목록으로 가요."],
    ],
  },  {
    id: "0005",
    title: ["Work alone, on top of the page", "나홀로 일해, 페이지 위로"],
    summary: [
      "The 0004 office, taken off its canvas. It floats over this page: hand a task in at the window on the bottom left, and the courier walks across the whole screen to the desk on the right.",
      "0004의 사무실을 캔버스 밖으로 꺼냈어요. 이 글 위에 떠 있는 레이어로, 왼쪽 아래 창구에 할 일을 적으면 동료가 화면 전체를 가로질러 오른쪽 책상까지 배달해요.",
    ],
    made: "2026-12-18",
    duration: 10,
    poster: 5,
    interactive: true,
    layout: "overlay",
    article: [
      {
        heading: ["What changed", "무엇이 달라졌나"],
        paragraphs: [
          ["0004 only moved inside a 1920×1080 stage. 0005 moves the same office to the top layer of the whole page. The reception window and the courier sit at the bottom left of your screen; the worker, the board and the bin stay fixed at the bottom right.", "0004는 1920×1080 무대 안에서만 움직였어요. 0005는 같은 사무실을 페이지 전체의 맨 위 레이어로 옮겼어요. 접수 창구와 배달하는 동료는 화면 왼쪽 아래에, 일하는 주인공과 보드, 쓰레기통은 화면 오른쪽 아래에 고정돼 있어요."],
          ["Hand a task in and the courier carries the paper overhead, walking right across this text. Scroll as much as you like: the office stays put, and the page underneath reads and clicks as usual.", "할 일을 접수하면 동료가 서류를 머리에 이고 이 글 위를 가로질러 걸어가요. 스크롤을 해도 사무실은 그 자리에 있고, 아래의 글은 평소처럼 읽고 누를 수 있어요."],
        ],
      },
      {
        heading: ["How it's built", "어떻게 만들었나"],
        paragraphs: [
          ["Everything is drawn on one transparent canvas that covers the window but lets clicks through (pointer-events: none). Only two places need clicks, the desk on the right and the window on the left, so each gets its own click area on top.", "화면 전체를 덮는 투명한 캔버스 하나에 그리되, 클릭은 통과시켜요(pointer-events: none). 클릭을 받아야 하는 곳은 오른쪽 책상과 왼쪽 창구뿐이라, 그 두 곳에만 클릭 영역을 따로 얹었어요."],
          ["The layout comes from the size of your browser window: the desk takes about a third of its width. Resize the window and the worker moves at once while the courier walks to his new spot. Movement and rules are the same code as 0004, given a different layout.", "배치는 브라우저 창 크기에서 계산해요. 오른쪽 책상은 창 너비의 약 3분의 1 크기예요. 창 크기를 바꾸면 주인공은 바로 옮겨 가고 동료는 새 자리까지 걸어가요. 움직임과 규칙은 0004와 같은 코드에 배치만 다르게 넣은 거예요."],
          ["Your list is kept in the same place as 0004 (this browser), so whatever you piled up there is on this desk too.", "할 일 목록은 0004와 같은 곳(이 브라우저)에 저장돼요. 0004에서 쌓아 둔 일이 이 책상에도 그대로 올라와요."],
        ],
      },
    ],
    controls: [
      ["Type a task in the reception window at the bottom left and press Enter. The courier walks across the screen and puts it on the desk at the bottom right.", "왼쪽 아래 접수 창구에 할 일을 적고 Enter를 누르세요. 동료가 화면을 가로질러 오른쪽 아래 책상에 올려놓아요."],
      ["Click a paper to put it on the board, keep clicking the board to rub it out, then drag the done paper into the bin.", "서류를 누르면 보드에 적히고, 보드를 계속 누르면 지워져요. 끝난 서류는 끌어서 쓰레기통에 넣어요."],
      ["Fold the office away with ✕ and open it again with the button at the bottom right. On small screens it starts folded.", "✕로 사무실을 접고, 오른쪽 아래 버튼으로 다시 열 수 있어요. 작은 화면에서는 접힌 채로 시작해요."],
    ],
  },  {
    id: "0006",
    title: ["Two on a beach, under your sky", "내 하늘 아래 해변의 둘"],
    summary: [
      "Everything so far in one page. The whole window is a canvas: a beach under the real weather where you are, and two characters who act on it. Sun cream when it's sunny, umbrellas in the rain, a walk on the sand when the wind blows.",
      "지금까지의 실험을 한 페이지에 모았어요. 브라우저 창 전체가 캔버스예요. 지금 있는 곳의 실제 날씨가 하늘에 나타나고, 두 캐릭터가 그 날씨에 맞춰 움직여요. 해가 뜨면 선크림을 발라 주고, 비가 오면 우산을 쓰고, 바람이 불면 백사장을 산책해요.",
    ],
    made: "2026-12-18",
    duration: 12,
    poster: 2.6,
    layout: "canvas",
    article: [
      {
        heading: ["What they do in each weather", "날씨마다 하는 일"],
        paragraphs: [
          ["Sunny: they take turns putting sun cream on each other under a beach umbrella. Rain: they walk under umbrellas, one jumping in a puddle now and then. Wind (20 km/h or more): a walk along the shore, hand in hand, leaving footprints.", "맑음: 파라솔 아래에서 번갈아 서로 선크림을 발라 줘요. 비: 우산을 쓰고 걷다가 한 명이 가끔 물웅덩이에 첨벙. 바람(시속 20km 이상): 손잡고 백사장을 산책하며 발자국을 남겨요."],
          ["Snow: a snowball fight around their snowman. Thunderstorm: both huddle under one big umbrella and jump at every flash. Fog: one brings a lantern to find the other. A clear night: by a campfire, pointing at shooting stars. Cloudy: they build a sandcastle together.", "눈: 눈사람을 사이에 두고 눈싸움. 천둥번개: 큰 우산 하나 아래 꼭 붙어 있다가 번쩍일 때마다 깜짝. 안개: 등불을 들고 서로를 찾아요. 맑은 밤: 모닥불 옆에서 별똥별을 가리켜요. 흐림: 둘이서 모래성을 쌓아요."],
        ],
      },
      {
        heading: ["What it's made of", "무엇으로 만들었나"],
        paragraphs: [
          ["The characters are the tag characters from 0002, the sky is 0003's live weather (asked again about once an hour while the page is open), and the text floats over the canvas like 0005's office floated over its page. Here the page itself is the canvas, header included.", "캐릭터는 0002의 태그 캐릭터, 하늘은 0003의 실시간 날씨(페이지를 열어 두면 한 시간에 한 번쯤 다시 받아요)예요. 0005에서 사무실이 페이지 위에 떠 있었다면, 여기서는 페이지 자체가 캔버스이고 헤더까지 그 위에 얹혀 있어요."],
          ["The beach is drawn as one 1920×1080 scene and cropped to fill your window, always keeping the sand and the two characters in view. Your city is estimated from your connection and shown at the bottom right; nothing is stored.", "해변은 1920×1080 장면 하나로 그리고, 창 크기에 맞게 잘라서 채워요. 어떤 크기에서도 모래사장과 두 캐릭터는 보이게 맞춰요. 도시는 접속 정보로 추정해 오른쪽 아래에 보여 주고, 따로 저장하지 않아요."],
        ],
      },
    ],
    controls: [
      ["See other weather: add ?weather=rain to the address (or clear, partly, cloudy, fog, snow, storm). Add &wind=40 for a windy day and &night=1 for night.", "다른 날씨 보기: 주소에 ?weather=rain(또는 clear, partly, cloudy, fog, snow, storm)을 붙여 보세요. 바람은 &wind=40, 밤은 &night=1."],
      ["On a wide screen this text scrolls in its own column, so the beach stays whole behind it.", "넓은 화면에서는 이 글이 왼쪽 칸 안에서 스크롤돼서, 뒤의 해변이 그대로 보여요."],
    ],
  },
  {
    id: "0007",
    title: ["TagWorks OS: a retro desktop", "TagWorks OS: 레트로 데스크톱"],
    summary: [
      "TagWorks as an old-school operating system. Apps open as windows you can drag, resize, minimise and maximise; there's a taskbar, a Start menu and a clock. The to-do window is the same list as the 0004 office, and the weather window shows your live sky.",
      "TagWorks를 옛날 운영체제처럼 꾸몄어요. 앱이 창으로 열리고, 창을 끌고, 크기를 바꾸고, 최소화·최대화할 수 있어요. 작업 표시줄과 시작 메뉴, 시계도 있어요. 할 일 창은 0004 사무실과 같은 목록이고, 날씨 창에는 지금 있는 곳의 하늘이 떠요.",
    ],
    made: "2026-12-21",
    duration: 10,
    poster: 0,
    interactive: true,
    layout: "desktop",
    article: [
      {
        heading: ["What's on the desktop", "바탕화면에 있는 것"],
        paragraphs: [
          ["Each TagWorks app has an icon: Notes, Account Book, Health Routine, Hosting and Bamboo Echo open as windows that introduce them, with a button to the real app. README.txt is a notepad you can write in; it stays in this browser.", "TagWorks 앱마다 아이콘이 있어요. 노트, 가계부, 건강루틴, 호스팅, 대나무숲은 앱을 소개하는 창으로 열리고, 실제 앱으로 가는 버튼이 있어요. README.txt는 직접 적을 수 있는 메모장이고, 이 브라우저에 남아요."],
          ["The to-do window is the same list as the office in 0004 and 0005: add a task here and it's on the desk there. Throwing a done task away fills the trash. The weather window shows 0003's live sky, and the clock on the taskbar is your own.", "할 일 창은 0004·0005 사무실과 같은 목록이에요. 여기서 추가하면 사무실 책상에도 올라가고, 끝낸 일을 버리면 휴지통이 채워져요. 날씨 창에는 0003의 실시간 하늘이 뜨고, 작업 표시줄 시계는 지금 쓰는 기기의 시간이에요."],
        ],
      },
      {
        heading: ["How it's built", "어떻게 만들었나"],
        paragraphs: [
          ["Unlike the canvas experiments, this one is ordinary HTML: every window is a real element you can select text in, tab through and read with a screen reader. A small window manager keeps track of position, size and order, and remembers your layout for next time.", "캔버스로 그린 다른 실험과 달리 이건 평범한 HTML이에요. 창 하나하나가 진짜 요소라서 글자를 선택하고, Tab으로 옮겨 다니고, 화면 낭독기로 읽을 수 있어요. 작은 창 관리자가 위치와 크기, 겹친 순서를 기억해서 다음에 와도 그대로예요."],
        ],
      },
    ],
    controls: [
      ["Double-click an icon to open it (on a phone, tap once). With a keyboard, Tab to an icon and press Enter.", "아이콘을 두 번 누르면 열려요(휴대폰은 한 번 탭). 키보드는 Tab으로 아이콘에 가서 Enter."],
      ["Drag a window by its title bar, resize it from the bottom-right corner, double-click the title bar to maximise.", "제목 표시줄을 끌어서 창을 옮기고, 오른쪽 아래 모서리로 크기를 바꾸고, 제목 표시줄을 두 번 누르면 최대화돼요."],
      ["The taskbar shows open windows: click one to bring it up or hide it. Start opens the menu, and Restart replays the boot.", "작업 표시줄에는 열린 창이 보여요. 누르면 앞으로 오거나 숨겨져요. 시작 버튼은 메뉴를 열고, 다시 시작은 부팅을 다시 보여 줘요."],
    ],
  },
  {
    id: "0008",
    title: ["Walk around TagWorks", "걸어서 둘러보는 TagWorks"],
    summary: [
      "The 0002 character goes for a walk through the whole site. Bounce the TAGWORKS letter blocks, then head-butt the # block under each signpost (Hosting, Everyday Apps, Labs, Web Design Lab, Blog, Request a Website) to open that section's card, with a link to the real page.",
      "0002의 캐릭터 태기가 사이트 전체를 걸어서 둘러봐요. TAGWORKS 글자 블록을 통통 튕기고, 표지판(호스팅, 생활 앱, 랩스, 웹디자인 랩, 블로그, 웹사이트 개발 의뢰) 아래 # 블록을 머리로 치면 그 메뉴 카드가 열리고, 실제 페이지로 갈 수 있어요.",
    ],
    made: "2026-12-21",
    duration: 21,
    poster: 8.6,
    interactive: true,
    controls: [
      ["Point to where you want to go: close by, the character walks; far away, it runs. The camera follows.", "가고 싶은 쪽을 가리키면 가까우면 걷고 멀면 달려요. 화면이 캐릭터를 따라가요."],
      ["Click (or tap, or press Space) to jump, and again in the air for a second jump. Arrow keys walk, Shift runs.", "클릭(탭, 스페이스)하면 점프, 공중에서 한 번 더 누르면 2단 점프. 방향키로 걷고 Shift로 달려요."],
      ["Jump into the # block under a signpost to open its card, then press the card's button to visit the page. The map at the top counts the signposts you've found.", "표지판 아래 # 블록을 머리로 치면 카드가 열리고, 카드의 버튼을 누르면 그 페이지로 가요. 위쪽 지도에 찾은 표지판 수가 표시돼요."],
    ],
  },
  {
    id: "0009",
    title: ["The page that falls down", "무너지는 페이지"],
    summary: [
      "Press the red button and the page gives way: every word, button and card shakes, then pours onto the floor under gravity. Drag the pieces, throw them, stack them as high as you can, and put the page back together with one button.",
      "빨간 버튼을 누르면 페이지가 버티지 못해요. 글자, 버튼, 카드가 하나하나 흔들리다가 중력을 받아 바닥으로 와르르 쏟아져요. 조각을 끌고, 던지고, 최대한 높이 쌓아 보고, 버튼 하나로 페이지를 다시 세울 수 있어요.",
    ],
    made: "2026-12-21",
    duration: 10,
    poster: 0,
    interactive: true,
    layout: "desktop",
    article: [
      {
        heading: ["Real elements, real bodies", "진짜 요소, 진짜 몸체"],
        paragraphs: [
          ["Nothing here is a picture of a page. The headline is split into words, and each word, menu pill, button and card is an ordinary element the browser laid out. When the page collapses, each one gets a Matter.js body of exactly its size, and the element follows its body with a CSS transform.", "여기 있는 건 페이지 그림이 아니에요. 제목은 단어로 나뉘어 있고, 단어, 메뉴, 버튼, 카드는 모두 브라우저가 배치한 평범한 요소예요. 페이지가 무너지면 요소마다 크기가 똑같은 Matter.js 몸체가 생기고, 요소는 CSS transform으로 자기 몸체를 따라 움직여요."],
          ["Because the elements never leave the layout, putting the page back is just a matter of easing every transform back to zero. The page is then exactly as it was, text you can select and links you can follow.", "요소가 레이아웃에서 빠지지 않기 때문에, 다시 세울 때는 transform을 0으로 되돌리기만 하면 돼요. 그러면 페이지는 원래대로, 글자를 선택하고 링크를 누를 수 있는 상태로 돌아와요."],
        ],
      },
      {
        heading: ["Stacking", "쌓기"],
        paragraphs: [
          ["Grab a piece and it hangs from a spring at your pointer, so you can swing it and throw it. The dashed line marks the tallest pile you've built; the record stays in this browser.", "조각을 잡으면 포인터에 매달린 용수철처럼 끌려와서, 흔들거나 던질 수 있어요. 점선은 지금까지 가장 높이 쌓은 높이고, 기록은 이 브라우저에 남아요."],
        ],
      },
    ],
    controls: [
      ["Press \"Collapse the page\" (in the page or at the bottom right).", "\"페이지 무너뜨리기\"를 눌러요(페이지 안이나 오른쪽 아래)."],
      ["Drag a piece with the mouse or a finger; let go while moving to throw it. Stack pieces to raise the height meter.", "마우스나 손가락으로 조각을 끌어요. 움직이면서 놓으면 던져져요. 조각을 쌓으면 높이가 올라가요."],
      ["\"Shake\" tosses everything up again; \"Put it back\" flies every piece home.", "\"흔들기\"는 모든 조각을 다시 튀어 오르게 하고, \"다시 세우기\"는 조각을 모두 제자리로 돌려보내요."],
    ],
  },
  {
    id: "0010",
    title: ["The billboard tower", "광고판 빌딩"],
    summary: [
      "A round tower wrapped in billboards, in 3D. Drag to turn it, find the board you want and click it to go there: every board is a TagWorks page. Taggy flies round the tower and taps the boards one by one.",
      "광고판으로 둘러싸인 원형 빌딩을 3D로 만들었어요. 끌어서 빌딩을 돌리다가 원하는 광고판을 찾아 누르면 그 페이지로 가요. 광고판은 모두 TagWorks 메뉴예요. 태기가 빌딩 주위를 날아다니며 광고판을 하나씩 톡톡 건드려요.",
    ],
    made: "2026-12-21",
    duration: 10,
    poster: 0,
    interactive: true,
    layout: "desktop",
    article: [
      {
        heading: ["A tower made of links", "링크로 지은 빌딩"],
        paragraphs: [
          ["There is no 3D model file and no WebGL here. The tower is CSS 3D: ten faces per floor, each turned round the centre with rotateY and pushed out with translateZ until they close into a ring. The billboards are ordinary links, so their text stays sharp, the keyboard can reach them, and clicking one simply opens the page.", "3D 모델 파일도, WebGL도 쓰지 않았어요. 빌딩은 CSS 3D예요. 층마다 면 10개를 rotateY로 돌리고 translateZ로 밀어내 고리처럼 이었어요. 광고판은 평범한 링크라서 글자가 선명하고, 키보드로도 갈 수 있고, 누르면 그냥 그 페이지가 열려요."],
          ["Faces turned away from you are darkened a little every frame, which is all the lighting there is. Taggy is drawn on a small canvas with the same drawing code as in 0002, and that canvas flies round the tower, always turned to face you.", "돌아선 면은 매 프레임 조금씩 어둡게 칠해요. 조명은 그게 전부예요. 태기는 0002와 같은 그림 코드로 작은 캔버스에 그려지고, 그 캔버스가 항상 이쪽을 보면서 빌딩 주위를 날아요."],
        ],
      },
    ],
    controls: [
      ["Drag left and right to turn the tower; up and down tilts it a little. Let go while moving and it keeps spinning.", "좌우로 끌면 빌딩이 돌고, 위아래로 끌면 조금 기울어요. 움직이면서 놓으면 계속 돌아요."],
      ["Click a board to open that page. The buttons along the bottom turn its board to the front.", "광고판을 누르면 그 페이지가 열려요. 아래 버튼을 누르면 그 광고판이 앞으로 돌아와요."],
      ["With the keyboard: Tab through the boards (the tower turns to each one), arrow keys turn it a side at a time.", "키보드로는 Tab으로 광고판을 차례로 고르고(빌딩이 그쪽으로 돌아요), 방향키로 한 면씩 돌려요."],
    ],
  },
  {
    id: "0011",
    title: ["The TagWorks gallery", "TagWorks 전시관"],
    summary: [
      "Walk through a gallery the way you walk a street in Street View. From the entrance lobby through the Everyday Apps hall, the Labs hall and the Making hall, the site hangs on the walls as pictures; out through the exit, and you're back at the entrance.",
      "스트리트뷰로 길을 걷듯 전시관을 걸어요. 입구 로비에서 생활 앱 관, 실험실, 만들기 관을 지나며 사이트의 메뉴들이 벽에 그림처럼 걸려 있어요. 출구로 나오면 다시 입구예요.",
    ],
    made: "2026-12-21",
    duration: 10,
    poster: 0,
    interactive: true,
    layout: "desktop",
    article: [
      {
        heading: ["Stops, not steps", "걸음 대신 관람 지점"],
        paragraphs: [
          ["Like Street View, you don't walk freely: the gallery has sixteen stops, four along each hall, and you move between them. That keeps every view composed and every picture reachable with a click or two, on a phone as much as with a mouse.", "스트리트뷰처럼 마음대로 걷지 않아요. 전시관에는 관마다 4곳씩 관람 지점 16곳이 있고, 그 사이를 옮겨 다녀요. 그래서 어디서 봐도 장면이 정돈되어 있고, 어떤 그림이든 클릭 한두 번이면 닿아요. 휴대폰에서도 마우스와 똑같이요."],
          ["The rooms are CSS 3D: walls, floors and ceilings are tiles placed in space, and the camera is one transform on the whole world. Tiles on the far side of the core, or behind you, are hidden as you go. The pictures are links, and the Web Design Lab wall lists every experiment straight from the lab's own list.", "방은 CSS 3D예요. 벽, 바닥, 천장은 공간에 놓인 타일이고, 카메라는 세상 전체에 거는 transform 하나예요. 가운데 기둥 너머나 등 뒤에 있는 타일은 걸어가는 동안 숨겨요. 그림은 링크이고, 웹디자인 랩 벽에는 실험실 목록에서 바로 가져온 모든 실험이 걸려 있어요."],
        ],
      },
    ],
    controls: [
      ["Drag to look around (up and down too, with a mouse).", "끌어서 둘러봐요(마우스로는 위아래도)."],
      ["Click the arrow on the floor, or anywhere ahead, to walk to the next stop; behind you walks back. The map's dots jump straight to a stop.", "바닥 화살표나 앞쪽 아무 곳을 누르면 다음 지점으로 걸어가고, 뒤쪽을 누르면 뒤로 가요. 지도의 점을 누르면 그 지점으로 바로 가요."],
      ["Click a picture to walk up to it; click it again to open its page. Keyboard: arrows or WASD to walk and turn, Tab to the pictures.", "그림을 누르면 그 앞으로 가고, 한 번 더 누르면 그 페이지가 열려요. 키보드는 방향키나 WASD로 걷고 돌고, Tab으로 그림을 골라요."],
    ],
  },
  {
    id: "0012",
    title: ["Moving type", "움직이는 타이포그래피"],
    summary: [
      "Hover a title and its letters fly apart, then land again: as comic lettering in a speech bubble, or as pen handwriting with a highlighter. Tried here on the blog's real posts, and now on the Labs and Web Design Lab lists too.",
      "제목에 마우스를 올리면 글자가 흩어졌다가 다시 모여요. 말풍선 속 만화 글씨로, 또는 형광펜 그은 손글씨로요. 여기서는 실제 블로그 글로 해 볼 수 있고, 랩스와 웹디자인 랩 목록에도 바로 적용했어요.",
    ],
    made: "2026-12-22",
    duration: 10,
    poster: 0,
    interactive: true,
    layout: "desktop",
    article: [
      {
        heading: ["Two copies of every title", "제목마다 두 벌의 글자"],
        paragraphs: [
          ["Each title is written twice, letter by letter. The page's own letters set the layout; the changed copy is laid exactly over them. On hover the first set flies apart and fades while the second flies in from the opposite way and lands, each letter a little later than the one before. Because the page's letters never leave their place in the layout, nothing around the title moves.", "제목마다 글자를 한 글자씩 두 벌 써 두었어요. 원래 글자가 자리를 잡고, 바뀐 글자는 그 위에 정확히 겹쳐 있어요. 마우스를 올리면 원래 글자는 흩어지며 사라지고, 바뀐 글자는 반대쪽에서 날아와 한 글자씩 조금씩 늦게 내려앉아요. 원래 글자가 레이아웃에서 빠지지 않으니 제목 주변은 하나도 움직이지 않아요."],
          ["It is CSS only: where each letter flies is set once from the title itself, so it scatters the same way every time, and the hover does the rest. That's why it works in the Labs and Web Design Lab lists, which are drawn on the server with no script. The handwriting is Nanum Pen Script, which covers Korean too; with reduced motion turned on, the letters simply cross-fade.", "CSS만 써요. 글자마다 날아갈 곳은 제목으로 한 번 정해 두어서 매번 똑같이 흩어지고, 나머지는 마우스 올리기가 해요. 그래서 스크립트 없이 서버에서 그리는 랩스와 웹디자인 랩 목록에도 그대로 붙었어요. 손글씨는 한글까지 되는 나눔펜 글꼴이고, 움직임 줄이기를 켜 두면 글자가 그냥 서서히 바뀌어요."],
        ],
      },
    ],
    controls: [
      ["Hover a title, or move to it with Tab. Click it to read the post.", "제목에 마우스를 올리거나 Tab으로 옮겨 가요. 누르면 그 글이 열려요."],
      ["Switch between speech bubble and handwriting with the buttons at the top.", "위쪽 버튼으로 말풍선과 손글씨를 바꿔요."],
      ["Write your own line in the box at the bottom and click into it to see it change.", "아래 칸에 직접 한 줄을 쓰고 그 칸을 누르면 바뀌는 모습을 볼 수 있어요."],
    ],
  },
  {
    id: "0013",
    title: ["The billboard tower menu", "광고탑 메뉴"],
    summary: [
      "0010's billboard tower, grown tall and thin and put to work as a side menu. It stands on the left, never wider than a quarter of the window; every board is a Web Design Lab experiment. Turn the tower, click a board, and the experiment's sample opens in the frame on the right.",
      "0010의 광고판 빌딩을 가늘고 높게 키워 왼쪽 메뉴로 썼어요. 화면 너비의 4분의 1을 넘지 않는 왼쪽에 서 있고, 광고판 하나하나가 웹디자인 랩 실험이에요. 빌딩을 돌려 광고판을 누르면 오른쪽 화면에 그 실험의 샘플이 열려요.",
    ],
    made: "2026-12-22",
    duration: 10,
    poster: 0,
    interactive: true,
    layout: "desktop",
    article: [
      {
        heading: ["A menu you can turn", "돌리는 메뉴"],
        paragraphs: [
          ["The tower has eight sides and seven floors, with two boards a floor, newest at the top, each floor turned three sides on from the one above so the boards wind round it. Clicking a board shows that experiment in the frame and swings the tower so its board faces you, lit up. The address keeps the choice (#0007), so a link opens on the same experiment.", "빌딩은 8면 7층이고 층마다 광고판이 2개, 최신 실험이 맨 위예요. 층마다 세 면씩 돌려 붙여서 광고판이 빌딩을 휘감듯 올라가요. 광고판을 누르면 그 실험이 오른쪽에 열리고, 빌딩이 돌아 그 광고판이 불 켜진 채 정면에 와요. 주소에 선택이 남아서(#0007) 링크로 열어도 같은 실험이 보여요."],
          ["Each experiment now has a bare version of itself at /webdesign/0007/embed: the stage, overlay, canvas or app alone, with no header and no text. Those pages can be framed by this site and by no other, and they're not counted as visits.", "실험마다 /webdesign/0007/embed 같은 '샘플만' 주소가 생겼어요. 머리글도 설명도 없이 스테이지, 오버레이, 캔버스, 앱만 보여요. 이 페이지는 이 사이트 안에서만 iframe에 넣을 수 있고, 방문 수에는 세지 않아요."],
        ],
      },
    ],
    controls: [
      ["Drag the tower left and right to turn it; up and down tilts it a little.", "빌딩을 좌우로 끌면 돌고, 위아래로 끌면 조금 기울어요."],
      ["Click a board to show that experiment on the right. Cmd/Ctrl-click opens its full page instead.", "광고판을 누르면 그 실험이 오른쪽에 열려요. Cmd/Ctrl을 누른 채 누르면 전체 페이지가 열려요."],
      ["The ↑ ↓ buttons above the frame (or the arrow keys, on the tower) go to the previous or next experiment; \"Open full page\" opens it in a new tab.", "화면 위의 ↑ ↓ 버튼(빌딩에서는 방향키)으로 이전·다음 실험으로 가고, \"전체 페이지로\"는 새 탭으로 열어요."],
    ],
  },
  {
    id: "0014",
    title: ["A webtoon that piles up", "쌓이는 웹툰"],
    summary: [
      "Scroll, and the cuts of a webtoon don't slide past: each one rises and lands on top of the pile, and the ones beneath fade, so your eye stays on the last two or three. The story is an original one, drawn for this page: two friends from a rainy alley, from eight years old to forty-eight.",
      "스크롤하면 웹툰 컷이 지나가는 게 아니라, 한 컷씩 올라와 위에 쌓이고 아래 컷은 흐려져요. 그래서 눈은 늘 최근 두세 컷에 머물러요. 이야기와 그림은 이 페이지를 위해 새로 만든 오리지널이에요. 비 오는 골목의 두 친구가 여덟 살부터 마흔여덟 살까지 자라는 이야기예요.",
    ],
    made: "2026-12-22",
    duration: 10,
    poster: 0,
    interactive: true,
    layout: "desktop",
    article: [
      {
        heading: ["A pile, not a strip", "띠가 아니라 더미"],
        paragraphs: [
          ["A webtoon is usually a long strip that slides up past you. Here the stage stands still and the scroll only drives time: each cut rises from below, turns a little as it lands, and settles on the cut before. Each landing pushes the older ones up, smaller and darker, until the fourth one back has gone, so the last two or three are what you read.", "웹툰은 보통 긴 띠가 위로 지나가요. 여기서는 무대가 가만히 있고 스크롤은 시간만 움직여요. 컷이 아래에서 올라와 살짝 돌며 내려앉고, 앞 컷 위에 쌓여요. 새 컷이 올 때마다 이전 컷은 위로 밀리며 작고 어두워지다가 네 번째 뒤에는 사라져요. 그래서 읽게 되는 건 늘 최근 두세 컷이에요."],
          ["\"The Light at the End of the Alley\" was written and drawn for this page, in SVG: sixteen cuts across forty years, small moments that pile up slowly and pay off all at once. A cut can also take a picture instead of its drawing, with a credit line under it, for images the site has the rights to use.", "「골목 끝의 불빛」은 이 페이지를 위해 쓰고 SVG로 그렸어요. 40년에 걸친 열여섯 컷으로, 작은 장면이 천천히 쌓이다가 한 번에 터지는 이야기예요. 사이트에 사용 권한이 있는 이미지라면 컷마다 그림 대신 사진을 넣고 아래에 출처를 표시할 수도 있어요."],
        ],
      },
    ],
    controls: [
      ["Scroll (or swipe, or press Space and the arrow keys) to bring in the next cut; scroll back up to take it away.", "스크롤(밀기, 스페이스, 방향키)하면 다음 컷이 올라오고, 위로 되돌리면 컷이 다시 내려가요."],
      ["The bar on the right shows how far along you are, with the year of the cut on top.", "오른쪽 막대에 읽은 만큼과 맨 위 컷의 연도가 나와요."],
    ],
  },
  {
    id: "0015",
    title: ["TagWorks Matcha: whisk your own bowl", "TagWorks Matcha: 직접 젓는 말차"],
    summary: [
      "A made-up matcha brand: the name fills with tea, then you whisk a live, simulated bowl. Quick W strokes raise fine foam; circles only swirl it.",
      "가상 말차 브랜드. 이름에 말차가 차오르고, 실시간으로 시뮬레이션되는 말차를 직접 저어요. W자로 빠르게 저으면 고운 거품이 일고, 원을 그리면 소용돌이만 생겨요.",
    ],
    made: "2026-12-23",
    duration: 10,
    poster: 0,
    interactive: true,
    layout: "desktop",
    article: [
      {
        heading: ["Tea that really flows", "진짜로 흐르는 말차"],
        paragraphs: [
          ["The bowl isn't a video. The tea is a small fluid simulation (stable fluids, on a 96×96 grid) that runs as you watch: the whisk pushes the flow, and the flow carries the dark clumps of powder and the foam with it. Each frame the tea is painted with light from the top left, a window reflected in the wet surface, and tiny bubbles once the foam comes up.", "다완 속 말차는 영상이 아니에요. 96×96 격자의 작은 유체 시뮬레이션(stable fluids)이 보는 동안 계속 돌아가요. 차선이 물살을 밀고, 물살이 진한 가루 덩어리와 거품을 함께 실어 날라요. 매 프레임 왼쪽 위에서 오는 빛, 젖은 표면에 비친 창문, 거품이 올라오면 생기는 작은 기포까지 함께 그려요."],
          ["Whisking is scored the way tea is really made. Usucha is whisked from the wrist in quick M or W strokes, so a stroke that turns back sharply counts for more than one that goes round: a brisk W finishes the bowl in seconds with fine foam, while circles take much longer and leave mostly swirl.", "젓는 점수도 실제 다도처럼 매겨요. 우스차는 손목으로 M자나 W자를 빠르게 그리며 저어요. 그래서 날카롭게 꺾어 돌아오는 동작이 빙빙 도는 동작보다 더 쳐줘요. W자로 빠르게 저으면 몇 초 만에 고운 거품으로 완성되고, 원을 그리면 훨씬 오래 걸리고 소용돌이만 남아요."],
          ["First, the name: big letters fill with matcha, with a pale line of foam riding the swaying surface, and the tea sloshes where the cursor passes. TagWorks Matcha is a made-up brand for this page.", "첫 화면은 이름이에요. 큰 글자에 말차가 차오르고, 출렁이는 표면에 연한 거품 줄이 얹히고, 커서가 지나가는 곳에서 말차가 출렁여요. TagWorks Matcha는 이 페이지를 위해 만든 가상 브랜드예요."],
        ],
      },
    ],
    controls: [
      ["Press on the bowl and drag to whisk; on a phone, use a finger. Quick side-to-side strokes make the best foam.", "다완을 누른 채 끌어서 저어요. 폰에서는 손가락으로요. 좌우로 빠르게 저으면 거품이 가장 잘 나요."],
      ["No mouse? Press Whisk with a tap: each press whisks for a second.", "마우스가 없으면 눌러서 젓기 버튼을 누르세요. 한 번 누를 때마다 1초씩 저어요."],
      ["When the bowl is done, Whisk another bowl pours a fresh one.", "완성되면 한 잔 더 젓기로 새로 따를 수 있어요."],
    ],
  },
  {
    id: "0016",
    title: ["TagWorks AI Survival Kit", "TagWorks AI 생존키트"],
    summary: [
      "The home page of a made-up company: a container that grows food, makes water, prints clothes and radios the neighbours. First deliveries from 2029.",
      "가상 회사의 홈페이지. 먹거리를 기르고, 물을 만들고, 옷을 프린트하고, 이웃과 통신하는 컨테이너예요. 첫 납품은 2029년부터예요.",
    ],
    made: "2026-12-23",
    duration: 10,
    poster: 0,
    interactive: true,
    layout: "desktop",
    article: [
      {
        heading: ["The product is the menu", "제품이 곧 메뉴"],
        paragraphs: [
          ["The first screen is the container with its side taken off. Each of the eight compartments is a drawing you can press, and it takes you to the part of the page that explains it. All of it is drawn in SVG, so there are no photos of a product that doesn't exist.", "첫 화면은 옆면을 떼어 낸 컨테이너예요. 여덟 칸을 하나씩 그렸고, 칸을 누르면 그 칸을 설명하는 곳으로 내려가요. 모두 SVG로 그려서, 있지도 않은 제품을 사진처럼 꾸미지 않았어요."],
          ["The numbers agree with each other. The harvest and water figures in the text are the same ones the calculator uses, so you can see where one kit stops being enough: three people can live from it in a mild climate, a fourth starts eating into the reserve, and linking a neighbour's kit fixes it.", "숫자끼리 서로 맞아요. 본문의 수확량과 물의 양을 계산기도 그대로 써요. 그래서 키트 하나로 모자라는 지점이 보여요. 온화한 지역에서 세 사람은 계속 살 수 있고, 네 사람부터는 비축분을 먹기 시작하고, 이웃 키트를 이으면 해결돼요."],
        ],
      },
    ],
    controls: [
      ["Press a compartment of the container to jump to it.", "컨테이너의 칸을 누르면 그 설명으로 이동해요."],
      ["In the calculator, change the number of people, the climate and how many kits are linked.", "계산기에서 사람 수, 사는 곳, 이어 쓰는 키트 수를 바꿔 보세요."],
    ],
  },
  {
    id: "0017",
    title: ["Flip the algorithm", "알고리즘 뒤집기"],
    summary: [
      "Ten identical balls in an iron plate. Press one and it hops, turns over in the air like takoyaki and lands as a window with a video you didn't choose.",
      "철판에 똑같은 공 열 개가 있어요. 누르면 타코야키처럼 팔딱 뛰어 뒤집히고, 내가 고르지 않은 영상이 나오는 창이 돼요.",
    ],
    made: "2027-01-01",
    duration: 10,
    poster: 0,
    interactive: true,
    layout: "desktop",
    article: [
      {
        heading: ["Nothing to choose from", "고를 것이 없는 화면"],
        paragraphs: [
          ["A feed shows you more of what you already watched. Here every ball looks the same, so there is no thumbnail to pick and no title to judge. You find out what it is after you flip it.", "피드는 이미 본 것과 비슷한 것을 더 보여 줘요. 여기서는 공이 모두 똑같아서 고를 썸네일도, 따져 볼 제목도 없어요. 무엇인지는 뒤집은 다음에 알게 돼요."],
          ["There are thirty videos, dealt ten at a time, and none repeats until all thirty have come up. YouTube plays them itself, and this page doesn't contact YouTube until you flip the first ball.", "영상은 30개이고 한 판에 10개씩 나와요. 30개가 다 나오기 전에는 겹치지 않아요. 영상은 유튜브가 직접 재생하고, 첫 공을 뒤집기 전에는 이 화면이 유튜브에 접속하지 않아요."],
        ],
      },
    ],
    controls: [
      ["Press a ball to flip it. On a large screen the video plays right there, without sound.", "공을 누르면 뒤집혀요. 큰 화면에서는 그 자리에서 소리 없이 재생돼요."],
      ["Enlarge a window to keep watching with sound. Press Esc or the dark area to go back.", "창을 크게 하면 소리와 함께 이어서 볼 수 있어요. Esc나 어두운 곳을 누르면 돌아가요."],
      ["Flip all ten and a new plate comes by itself. Press New plate earlier and the open windows turn back over first.", "열 개를 다 뒤집으면 새 판이 저절로 나와요. 중간에 새 판 굽기를 누르면 열린 창이 모두 다시 뒤집힌 다음 바뀌어요."],
    ],
  },
];

export function isWebdesignId(value: string) {
  return /^\d{4}$/.test(value);
}

export function getWebdesign(id: string) {
  return WEBDESIGNS.find((item) => item.id === id);
}

/** The experiments before and after this one, by number. */
export function webdesignNeighbors(id: string) {
  const ordered = [...WEBDESIGNS].sort((a, b) => a.id.localeCompare(b.id));
  const index = ordered.findIndex((item) => item.id === id);
  return { previous: index > 0 ? ordered[index - 1] : undefined, next: index >= 0 ? ordered[index + 1] : undefined };
}

/** Newest first for the list page. */
export function webdesignsNewestFirst() {
  return [...WEBDESIGNS].sort((a, b) => b.id.localeCompare(a.id));
}

/** `?t=3.5` → 3.5 within the loop; anything else → null. */
export function parseStageTime(value: string | null | undefined, duration: number) {
  if (value == null || value.trim() === "") return null;
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  return Math.min(seconds, duration);
}
