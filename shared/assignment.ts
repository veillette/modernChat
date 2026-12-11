// Public problem statements. Both the web page and the Worker import this file.
// Do not put answers here: this file is shipped to every student's browser.

export interface Problem {
  id: string;
  title: string;
  topic: string;
  /** Markdown with KaTeX math ($...$ inline, $$...$$ display). */
  statement: string;
}

export const ASSIGNMENT_TITLE = 'Modern Physics — Homework 1';

export const CONSTANTS = String.raw`
Useful constants: $c = 2.998\times10^{8}\ \text{m/s}$,
$h = 6.626\times10^{-34}\ \text{J·s}$,
$hc = 1240\ \text{eV·nm}$,
$m_e = 9.109\times10^{-31}\ \text{kg}$ ($m_ec^2 = 0.511\ \text{MeV}$),
$e = 1.602\times10^{-19}\ \text{C}$,
$a_0 = 0.0529\ \text{nm}$.
`;

export const PROBLEMS: Problem[] = [
  {
    id: 'p1',
    title: 'Problem 1 — Cosmic-ray muons',
    topic: 'Time dilation and length contraction',
    statement: String.raw`
A muon is created in the upper atmosphere and moves straight down at $v = 0.995c$.
Its mean lifetime in its own rest frame is $\tau_0 = 2.20\ \mu\text{s}$.

**(a)** Find the Lorentz factor $\gamma$.

**(b)** What is the muon's mean lifetime as measured by an observer on the ground?

**(c)** How far does a typical muon travel in the ground frame before decaying?
Compare with the distance you would predict without relativity.

**(d)** In the muon's frame, how thick does a $15.0\ \text{km}$ layer of atmosphere appear?
`,
  },
  {
    id: 'p2',
    title: 'Problem 2 — A fast electron',
    topic: 'Relativistic energy and momentum',
    statement: String.raw`
An electron moves at $v = 0.900c$.

**(a)** Find its total energy $E$ in MeV.

**(b)** Find its kinetic energy $K$ in MeV.

**(c)** Find its momentum in $\text{MeV}/c$.

**(d)** What kinetic energy does the classical formula $\tfrac12 mv^2$ give? By what factor is it off?
`,
  },
  {
    id: 'p3',
    title: 'Problem 3 — Photoelectric effect',
    topic: 'Photons and the work function',
    statement: String.raw`
Ultraviolet light of wavelength $\lambda = 250\ \text{nm}$ shines on a clean metal surface.
The stopping potential for the emitted electrons is $V_s = 1.20\ \text{V}$.

**(a)** What is the energy of one incident photon, in eV?

**(b)** What is the work function $\phi$ of the metal?

**(c)** What is the threshold (longest) wavelength that can eject electrons from this metal?

**(d)** What is the maximum speed of the ejected electrons?
`,
  },
  {
    id: 'p4',
    title: 'Problem 4 — Compton scattering',
    topic: 'Photon–electron collisions',
    statement: String.raw`
X-rays of wavelength $\lambda = 0.0710\ \text{nm}$ scatter off nearly free electrons in a carbon block.
A detector records the photons scattered at $\theta = 90.0^\circ$.

**(a)** What is the Compton shift $\Delta\lambda$?

**(b)** What is the wavelength $\lambda'$ of the scattered photons?

**(c)** How much kinetic energy (in eV) does the recoiling electron carry away?
`,
  },
  {
    id: 'p5',
    title: 'Problem 5 — Electron diffraction',
    topic: 'de Broglie waves',
    statement: String.raw`
In a version of the Davisson–Germer experiment, electrons start from rest and are accelerated
through a potential difference of $54.0\ \text{V}$.

**(a)** What is the de Broglie wavelength of the electrons? (Is a non-relativistic treatment justified?)

**(b)** The electrons strike a crystal whose surface atoms are spaced $d = 0.215\ \text{nm}$ apart.
At what angle does the first-order maximum appear? Use $d\sin\theta = n\lambda$.

**(c)** Find the de Broglie wavelength of a $0.145\ \text{kg}$ baseball moving at $40\ \text{m/s}$.
Why do we never see baseballs diffract?
`,
  },
  {
    id: 'p6',
    title: 'Problem 6 — The Bohr hydrogen atom',
    topic: 'Energy levels and spectra',
    statement: String.raw`
In the Bohr model the hydrogen energy levels are $E_n = -\dfrac{13.6\ \text{eV}}{n^2}$.

**(a)** Find the energy of the photon emitted in the $n = 3 \to n = 2$ transition.

**(b)** Find its wavelength. In what part of the spectrum is it, and what is this line called?

**(c)** How much energy is needed to ionize a hydrogen atom that starts in $n = 2$?

**(d)** What is the radius of the $n = 3$ Bohr orbit?
`,
  },
  {
    id: 'p7',
    title: 'Problem 7 — Particle in a box',
    topic: 'The infinite square well',
    statement: String.raw`
An electron is trapped in a one-dimensional infinite square well of width $L = 0.500\ \text{nm}$.
The normalized stationary states are $\psi_n(x) = \sqrt{2/L}\,\sin(n\pi x/L)$ for $0 \le x \le L$.

**(a)** Find the ground-state energy $E_1$ in eV.

**(b)** Find the energy $E_2$, and the wavelength of the photon emitted when the electron drops from $n = 2$ to $n = 1$.

**(c)** In the ground state, what is the probability of finding the electron in the middle third of the well,
$L/3 \le x \le 2L/3$? Compare with the classical answer.
`,
  },
];

export function findProblem(id: string): Problem | undefined {
  return PROBLEMS.find((p) => p.id === id);
}
