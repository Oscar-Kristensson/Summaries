import type { FigureSetup } from '../../runtime';
import { drawStroke } from '../../shared/animations';

// Bit order: g f e d c b a
const SEGMENT_MAP: Record<string, number> = {
  '0': 0b0111111,
  '1': 0b0000110,
  '2': 0b1011011,
  '3': 0b1001111,
  '4': 0b1100110,
  '5': 0b1101101,
  '6': 0b1111101,
  '7': 0b0000111,
  '8': 0b1111111,
  '9': 0b1101111,
  '-': 0b1000000,
  ' ': 0b0000000,
};

const SEGMENTS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'] as const;
const DUNIT_ANIM_STAGGER: number = 150; // ms


const BITS_PER_DIGIT = 4;

function updateBinaryTraces(
  traces: NodeListOf<Element> | Element[],
  hhmmss: string,
  msbFirst = true
): void {
    for (let i = traces.length - 1; i >= 0; i--){
        const trace = traces[traces.length - 1 - i];
        const digitIndex = Math.floor(i / BITS_PER_DIGIT);
        const bitInGroup = i % BITS_PER_DIGIT;
        const bitShift = msbFirst ? BITS_PER_DIGIT - 1 - bitInGroup : bitInGroup;

        const digitChar = hhmmss[digitIndex];
        const digitValue = digitChar ? Number.parseInt(digitChar, 10) : 0;
        const isActive = Number.isFinite(digitValue)
          ? Boolean((digitValue >> bitShift) & 1)
          : false;

        trace.classList.toggle('active', isActive);
    }
}



function renderDigit(svgElement: SVGGElement, char: string): void {
  const mask = SEGMENT_MAP[char] ?? 0;

  SEGMENTS.forEach((segName, index) => {
    const isOn = Boolean((mask >> index) & 1);
    const el = svgElement.querySelector(`[data-seg="${segName}"]`);
    el?.classList.toggle('on', isOn);
  });
}







const setup: FigureSetup = ({ svg }) => {
    const segment7_displays = svg.querySelectorAll(".segment_display")


    const ics = svg.querySelectorAll(".ic");
    ics.forEach((ic, index) => {
        if (ic instanceof SVGUseElement) {
            ic.style.animationDelay = `${DUNIT_ANIM_STAGGER * (index)}ms`
        }
    })

    const duints = svg.querySelectorAll(".dunit");
    duints.forEach((dunit, index) => {
        if (dunit instanceof SVGGElement) {
            dunit.style.animationDelay = `${DUNIT_ANIM_STAGGER * (index + ics.length)}ms`
        }
    })

    const pcb_traces = svg.querySelectorAll(".pcb-trace ");
    pcb_traces.forEach((trace, index) => {
        drawStroke(trace, index * DUNIT_ANIM_STAGGER, 350)
    })



    function render7SegDisplays() {
        const now: Date = new Date();

        // Pad to ensure it's always 2 characters (e.g., "07" instead of "7")
        const hours: string = String(now.getHours()).padStart(2, "0");
        const minutes: string = String(now.getMinutes()).padStart(2, "0");
        const seconds: string = String(now.getSeconds()).padStart(2, "0");

        // Combine into an hhmmss string (e.g., "143005")
        const hhmmss: string = `${hours}${minutes}${seconds}`;

        segment7_displays.forEach((disp, index: number) => {
            if (disp instanceof SVGGElement) {
                renderDigit(disp, hhmmss[index])

            }
        })

        updateBinaryTraces(pcb_traces, hhmmss)



    }


    setTimeout(() => {
        setInterval(render7SegDisplays, 1000);
    }, 0 + DUNIT_ANIM_STAGGER * (ics.length + duints.length))








};




export default setup;
