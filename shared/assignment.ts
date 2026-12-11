// Public problem statements. Both the web page and the Worker import this file.
// Do not put answers here: this file is shipped to every student's browser.
// Problem ids must be unique across all assignments: the client sends only the id.
// Homework 1 keeps its original ids (p1–p7) so saved conversations and solutions still match.

export interface Problem {
  id: string;
  title: string;
  topic: string;
  /** Markdown with KaTeX math ($...$ inline, $$...$$ display). */
  statement: string;
}

export interface Assignment {
  id: string;
  title: string;
  /** Markdown shown under the problems and given to the tutor. */
  constants: string;
  problems: Problem[];
}

const HW1: Assignment = {
  id: 'hw1',
  title: 'Modern Physics — Homework 1',
  constants: String.raw`
Useful constants: $c = 2.998\times10^{8}\ \text{m/s}$,
$h = 6.626\times10^{-34}\ \text{J·s}$,
$hc = 1240\ \text{eV·nm}$,
$m_e = 9.109\times10^{-31}\ \text{kg}$ ($m_ec^2 = 0.511\ \text{MeV}$),
$e = 1.602\times10^{-19}\ \text{C}$,
$a_0 = 0.0529\ \text{nm}$.
`,
  problems: [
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
  ],
};

const HW2: Assignment = {
  id: 'hw2',
  title: 'Modern Physics — Homework 2: Quantum mechanics',
  constants: String.raw`
Useful constants: $h = 6.626\times10^{-34}\ \text{J·s}$,
$\hbar = 1.055\times10^{-34}\ \text{J·s}$,
$hc = 1240\ \text{eV·nm}$,
$c = 2.998\times10^{8}\ \text{m/s}$,
$m_e = 9.109\times10^{-31}\ \text{kg}$,
$m_p = 1.673\times10^{-27}\ \text{kg}$,
$e = 1.602\times10^{-19}\ \text{C}$,
$a_0 = 0.0529\ \text{nm}$.
`,
  problems: [
    {
      id: 'hw2-p1',
      title: 'Problem 1 — The uncertainty principle',
      topic: 'Heisenberg uncertainty relations',
      statement: String.raw`
Use $\Delta x\,\Delta p \ge \hbar/2$ and $\Delta E\,\Delta t \ge \hbar/2$.

**(a)** An electron is confined to a region the size of an atom, $\Delta x = 0.10\ \text{nm}$.
Find the minimum uncertainty in its momentum, and estimate its kinetic energy (in eV) by taking $p \approx \Delta p$.

**(b)** Repeat for a proton confined to a nucleus, $\Delta x = 5.0\ \text{fm}$. Give the kinetic energy in MeV.
Is a non-relativistic treatment reasonable?

**(c)** An excited atomic state has a lifetime of $10\ \text{ns}$.
Find the minimum uncertainty in its energy (in eV) and the corresponding spread in the frequency of the emitted light.
`,
    },
    {
      id: 'hw2-p2',
      title: 'Problem 2 — A vibrating molecule',
      topic: 'The quantum harmonic oscillator',
      statement: String.raw`
Model the HCl molecule as a quantum harmonic oscillator with effective spring constant $k = 480\ \text{N/m}$
and reduced mass $\mu = 1.63\times10^{-27}\ \text{kg}$. The energy levels are $E_n = \left(n + \tfrac12\right)\hbar\omega$.

**(a)** Find the angular frequency $\omega$ of the oscillator.

**(b)** Find the zero-point energy $E_0$ in eV.

**(c)** Find the wavelength of the photon absorbed in the $n = 0 \to n = 1$ transition. In what part of the spectrum is it?

**(d)** A classical oscillator with energy $E_0$ would have a turning point at amplitude $A$. Find $A$.
Is the quantum particle ever found beyond $A$?
`,
    },
    {
      id: 'hw2-p3',
      title: 'Problem 3 — Tunneling through a barrier',
      topic: 'Quantum tunneling',
      statement: String.raw`
An electron with energy $E = 2.0\ \text{eV}$ meets a rectangular barrier of height $U_0 = 5.0\ \text{eV}$ and width $L$.
For a thick barrier the transmission probability is approximately $T \approx e^{-2\kappa L}$, with $\kappa = \sqrt{2m(U_0 - E)}/\hbar$.

**(a)** Find $\kappa$ in $\text{nm}^{-1}$.

**(b)** Estimate $T$ for $L = 0.50\ \text{nm}$.

**(c)** Estimate $T$ for $L = 1.00\ \text{nm}$. By what factor did doubling the width change $T$?

**(d)** What would $T$ be for a proton with the same energy and the $0.50\ \text{nm}$ barrier? What does this say about tunneling of heavy particles?
`,
    },
    {
      id: 'hw2-p4',
      title: 'Problem 4 — Expectation values in a box',
      topic: 'Expectation values and uncertainty',
      statement: String.raw`
A particle of mass $m$ is in the ground state of an infinite square well of width $L$:
$\psi_1(x) = \sqrt{2/L}\,\sin(\pi x/L)$ for $0 \le x \le L$.

**(a)** Find $\langle x \rangle$. Can you get it without integrating?

**(b)** Find $\langle x^2 \rangle$.

**(c)** Find $\Delta x = \sqrt{\langle x^2\rangle - \langle x\rangle^2}$ as a multiple of $L$.

**(d)** Given $\langle p \rangle = 0$ and $\langle p^2 \rangle = (\pi\hbar/L)^2$, find $\Delta p$ and show that $\Delta x\,\Delta p$ satisfies the uncertainty principle.
`,
    },
    {
      id: 'hw2-p5',
      title: 'Problem 5 — Quantum numbers of hydrogen',
      topic: 'The hydrogen atom in quantum mechanics',
      statement: String.raw`
**(a)** For the $n = 3$ shell of hydrogen, list the allowed values of $\ell$ and $m_\ell$.
How many distinct states are there, counting spin?

**(b)** For an electron with $\ell = 2$, find the magnitude of the orbital angular momentum $|\vec L|$ in units of $\hbar$.

**(c)** What is the smallest possible angle between $\vec L$ and the $z$-axis when $\ell = 2$? Why can $\vec L$ never point exactly along $z$?

**(d)** The ground-state radial probability density is $P(r) = \dfrac{4r^2}{a_0^3}\,e^{-2r/a_0}$.
Show that the most probable radius is $a_0$, and find the probability that the electron is within $r = a_0$ of the nucleus.
`,
    },
    {
      id: 'hw2-p6',
      title: 'Problem 6 — A particle in a cubic box',
      topic: 'Three-dimensional wells and degeneracy',
      statement: String.raw`
An electron is confined in a cubic box of side $L = 0.500\ \text{nm}$. Its energies are
$E = \dfrac{h^2}{8mL^2}\left(n_x^2 + n_y^2 + n_z^2\right)$ with $n_x, n_y, n_z = 1, 2, 3, \dots$

**(a)** Find $E_0 = h^2/8mL^2$ in eV, and the ground-state energy.

**(b)** List the first four distinct energy levels and the degeneracy of each.

**(c)** Find the wavelength of the photon emitted when the electron drops from the first excited level to the ground state.
`,
    },
  ],
};

const HW3: Assignment = {
  id: 'hw3',
  title: 'Modern Physics — Homework 3: Atoms, solids and radiation',
  constants: String.raw`
Useful constants: $h = 6.626\times10^{-34}\ \text{J·s}$,
$\hbar = 1.055\times10^{-34}\ \text{J·s}$,
$hc = 1240\ \text{eV·nm}$,
$c = 2.998\times10^{8}\ \text{m/s}$,
$m_e = 9.109\times10^{-31}\ \text{kg}$,
$e = 1.602\times10^{-19}\ \text{C}$,
$k_B = 1.381\times10^{-23}\ \text{J/K}$,
$\sigma = 5.670\times10^{-8}\ \text{W/(m}^2\text{K}^4)$,
Wien constant $b = 2.898\times10^{-3}\ \text{m·K}$,
$\mu_B = 9.274\times10^{-24}\ \text{J/T}$.
`,
  problems: [
    {
      id: 'hw3-p1',
      title: 'Problem 1 — Blackbody radiation',
      topic: 'Wien and Stefan–Boltzmann laws',
      statement: String.raw`
Treat the Sun as a blackbody with surface temperature $T = 5800\ \text{K}$ and radius $R_\odot = 6.96\times10^{8}\ \text{m}$.

**(a)** At what wavelength does the Sun's spectrum peak?

**(b)** What power does each square metre of the Sun's surface radiate?

**(c)** Find the Sun's total luminosity, and the intensity of sunlight at Earth's distance, $1.496\times10^{11}\ \text{m}$.

**(d)** Human skin is at about $307\ \text{K}$. At what wavelength does it radiate most strongly? Why do thermal cameras work in the infrared?
`,
    },
    {
      id: 'hw3-p2',
      title: 'Problem 2 — Building the periodic table',
      topic: 'Pauli exclusion and electron configurations',
      statement: String.raw`
**(a)** Use the Pauli exclusion principle to find the maximum number of electrons in a subshell with orbital quantum number $\ell$,
and in a shell with principal quantum number $n$. How many electrons fit in the $n = 4$ shell?

**(b)** Write the ground-state electron configurations of sodium ($Z = 11$), chlorine ($Z = 17$) and iron ($Z = 26$).

**(c)** Why does the $4s$ subshell fill before $3d$?

**(d)** Explain, using the configurations, why sodium and chlorine react so readily with each other, while neon ($Z = 10$) is inert.
`,
    },
    {
      id: 'hw3-p3',
      title: 'Problem 3 — The Zeeman effect',
      topic: 'Atoms in a magnetic field',
      statement: String.raw`
The hydrogen Lyman-$\alpha$ line ($2p \to 1s$) has wavelength $121.6\ \text{nm}$.
The atom is placed in a uniform magnetic field $B = 2.00\ \text{T}$. Ignore electron spin (the normal Zeeman effect).

**(a)** Into how many sublevels does the $2p$ level split? What is the energy spacing between adjacent sublevels, in eV?

**(b)** How many spectral lines are seen for the $2p \to 1s$ transition, and why not more?

**(c)** Find the wavelength separation $\Delta\lambda$ between adjacent lines. Would you need a good spectrometer to see it?
`,
    },
    {
      id: 'hw3-p4',
      title: "Problem 4 — Moseley's law",
      topic: 'Characteristic X-rays',
      statement: String.raw`
For a $K_\alpha$ X-ray, an $n = 2$ electron fills a vacancy in the $n = 1$ shell. It sees the nucleus screened by the one remaining $1s$ electron,
so its energy is roughly $E \approx (10.2\ \text{eV})(Z - 1)^2$.

**(a)** Where does the $10.2\ \text{eV}$ come from?

**(b)** Estimate the energy and wavelength of the $K_\alpha$ line of copper ($Z = 29$).

**(c)** An unknown metal target emits a $K_\alpha$ line at $0.0709\ \text{nm}$. Identify the element.
`,
    },
    {
      id: 'hw3-p5',
      title: 'Problem 5 — Electrons in a metal',
      topic: 'The free-electron model and the Fermi energy',
      statement: String.raw`
Copper has one conduction electron per atom, with density $n = 8.49\times10^{28}\ \text{m}^{-3}$.
In the free-electron model the Fermi energy is $E_F = \dfrac{\hbar^2}{2m}\left(3\pi^2 n\right)^{2/3}$.

**(a)** Find the Fermi energy of copper in eV.

**(b)** Find the speed of an electron at the Fermi energy.

**(c)** Find the Fermi temperature $T_F = E_F/k_B$. Compare $k_BT$ at room temperature with $E_F$.

**(d)** Use (c) to explain why conduction electrons contribute almost nothing to the heat capacity of a metal at room temperature.
`,
    },
    {
      id: 'hw3-p6',
      title: 'Problem 6 — Band gaps, LEDs and detectors',
      topic: 'Semiconductors',
      statement: String.raw`
**(a)** Silicon has a band gap of $1.12\ \text{eV}$. What is the longest wavelength of light it can absorb by promoting an electron across the gap?

**(b)** Can a silicon photodiode detect the $1550\ \text{nm}$ light used in fibre-optic networks? Explain.

**(c)** A gallium nitride LED has a band gap of $3.4\ \text{eV}$. What wavelength does it emit, and what colour is that?

**(d)** A red LED emits at $630\ \text{nm}$. Estimate the band gap of its semiconductor.
`,
    },
  ],
};

const HW4: Assignment = {
  id: 'hw4',
  title: 'Modern Physics — Homework 4: Nuclear and particle physics',
  constants: String.raw`
Useful constants: $1\ \text{u} = 1.66054\times10^{-27}\ \text{kg} = 931.494\ \text{MeV}/c^2$,
$m(^1\text{H}) = 1.007825\ \text{u}$,
$m_n = 1.008665\ \text{u}$,
$m(^4\text{He}) = 4.002602\ \text{u}$,
$m_ec^2 = 0.511\ \text{MeV}$,
$ke^2 = 1.44\ \text{MeV·fm}$,
$N_A = 6.022\times10^{23}\ \text{mol}^{-1}$,
$1\ \text{MeV} = 1.602\times10^{-13}\ \text{J}$,
nuclear radius $R = (1.2\ \text{fm})A^{1/3}$.
Atomic masses include the electrons.
`,
  problems: [
    {
      id: 'hw4-p1',
      title: 'Problem 1 — Nuclear size and binding energy',
      topic: 'Nuclear structure',
      statement: String.raw`
The atomic mass of iron-56 ($Z = 26$) is $55.934936\ \text{u}$.

**(a)** Estimate the radius of the $^{56}\text{Fe}$ nucleus.

**(b)** Estimate the density of nuclear matter. Does it depend on $A$?

**(c)** Find the total binding energy of $^{56}\text{Fe}$ in MeV, and the binding energy per nucleon.
(Why can you use the mass of a hydrogen atom instead of a bare proton?)

**(d)** Iron-56 is near the peak of the binding-energy curve. What does that tell you about where fission and fusion can release energy?
`,
    },
    {
      id: 'hw4-p2',
      title: 'Problem 2 — A medical isotope',
      topic: 'Radioactive decay',
      statement: String.raw`
Iodine-131, used to treat thyroid disease, has a half-life of $8.02\ \text{days}$.
A hospital receives a sample with activity $3.70\times10^{8}\ \text{Bq}$ ($10.0\ \text{mCi}$).

**(a)** Find the decay constant $\lambda$ in $\text{s}^{-1}$.

**(b)** How many $^{131}\text{I}$ nuclei are in the sample? What is their mass?

**(c)** What is the activity after $30.0\ \text{days}$?

**(d)** How long until the activity falls to $1.00\%$ of its initial value?
`,
    },
    {
      id: 'hw4-p3',
      title: 'Problem 3 — Radiocarbon dating',
      topic: 'Exponential decay as a clock',
      statement: String.raw`
Living organisms keep a steady ratio of $^{14}\text{C}$ to $^{12}\text{C}$, giving a carbon activity of
$15.3$ decays per minute per gram. Carbon-14 has a half-life of $5730\ \text{years}$.

**(a)** Why does the activity start to fall when the organism dies?

**(b)** A $25.0\ \text{g}$ sample of charcoal from an ancient campfire shows $95.0$ decays per minute. How old is it?

**(c)** Why is radiocarbon dating unreliable for samples older than about $50\,000$ years?
`,
    },
    {
      id: 'hw4-p4',
      title: 'Problem 4 — Alpha decay of uranium',
      topic: 'Q-values and tunneling',
      statement: String.raw`
Uranium-238 decays by $^{238}\text{U} \to {}^{234}\text{Th} + \alpha$.
Atomic masses: $m(^{238}\text{U}) = 238.050788\ \text{u}$, $m(^{234}\text{Th}) = 234.043601\ \text{u}$.

**(a)** Find the energy released, $Q$, in MeV.

**(b)** Use momentum conservation to find how $Q$ is shared: what is the kinetic energy of the alpha particle, and of the thorium nucleus?

**(c)** Estimate the height of the Coulomb barrier the alpha must cross, taking the separation as the sum of the two nuclear radii.

**(d)** Compare (b) and (c). How can the alpha get out at all, and why is the half-life of $^{238}\text{U}$ so long?
`,
    },
    {
      id: 'hw4-p5',
      title: 'Problem 5 — Fission and fusion',
      topic: 'Nuclear energy',
      statement: String.raw`
**(a)** Each fission of $^{235}\text{U}$ releases about $200\ \text{MeV}$. How much energy is released by the complete fission of $1.00\ \text{kg}$ of $^{235}\text{U}$?
Compare with burning $1.00\ \text{kg}$ of coal (about $3\times10^{7}\ \text{J}$).

**(b)** Find the $Q$-value of the deuterium–tritium fusion reaction $^2\text{H} + {}^3\text{H} \to {}^4\text{He} + n$.
Atomic masses: $m(^2\text{H}) = 2.014102\ \text{u}$, $m(^3\text{H}) = 3.016049\ \text{u}$.

**(c)** How is the energy shared between the neutron and the alpha particle? (Neglect the initial kinetic energies.)

**(d)** Find the energy released per kilogram of D–T fuel and compare it with (a).
`,
    },
    {
      id: 'hw4-p6',
      title: 'Problem 6 — Allowed or forbidden?',
      topic: 'Conservation laws in particle physics',
      statement: String.raw`
For each process, decide whether it can occur. If it cannot, name a conservation law it violates.
If it can, say which interaction (strong, electromagnetic or weak) is responsible.

**(a)** $n \to p + e^- + \bar\nu_e$

**(b)** $p \to n + e^+ + \nu_e$ (a free proton at rest)

**(c)** $p \to e^+ + \gamma$

**(d)** $\pi^- + p \to K^0 + \Lambda^0$

**(e)** $\Lambda^0 \to p + \pi^-$

**(f)** $\mu^- \to e^- + \bar\nu_e + \nu_\mu$
`,
    },
  ],
};

export const ASSIGNMENTS: Assignment[] = [HW1, HW2, HW3, HW4];

/** Find a problem by id in any assignment, together with its assignment. */
export function findProblem(id: string): { assignment: Assignment; problem: Problem } | undefined {
  for (const assignment of ASSIGNMENTS) {
    const problem = assignment.problems.find((p) => p.id === id);
    if (problem) return { assignment, problem };
  }
  return undefined;
}
