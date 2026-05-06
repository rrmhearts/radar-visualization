# Radar Antenna Visualizer

An interactive, React-based educational tool for visualizing and understanding radar antenna radiation patterns, beam steering, and array physics. 

This simulator generates normalized 2D polar plots of various antenna types, allowing users to manipulate physical parameters like aperture size, element count ($N$), and element spacing ($d$), while observing the resulting changes to the main lobe, sidelobes, and grating lobes in real-time.

## Quick Start: How to Run

This project is built using standard React and pure CSS. It requires no heavy external mathematical or plotting libraries, as all physics calculations and rendering are handled natively via the HTML5 Canvas API.

### Prerequisites
* [Node.js](https://nodejs.org/) (v14 or higher recommended)

### Installation & Setup

1. **Clone the project:**
   This repository was created with Vite:
   ```bash
   npm create vite@latest radar-sim -- --template react
   cd radar-sim
   npm install
   ```
   You may need to run `npm install` to install necesary packages.
2. **Start the Development Server:**
   ```bash
   npm run dev
   ```
3. **View the Application:**
   Open your browser and navigate to `http://localhost:5173` (or the port specified by Vite).

<p align="center"><img src="./demo.png" width="700"></p>

---

## 📡 Tutorial: Understanding Antenna Radiation Patterns

In radar systems, an antenna acts as the critical transducer between guided electrical signals and free-space electromagnetic waves. However, antennas do not radiate energy equally in all directions. Instead, they focus energy into specific geometric shapes known as **radiation patterns**.

This simulator normalizes these patterns on a scale of $0$ to $1$, allowing us to easily compare the shapes of the beams. The largest concentration of energy is called the **Main Lobe** (or boresight). Unwanted, smaller concentrations of energy radiated in other directions are called **Sidelobes**. A primary goal of radar engineering is maximizing the main lobe (directivity) while minimizing sidelobes, as sidelobes can pick up clutter, ground bounce, or enemy jamming.

### Antenna Types and Mathematical Models

The simulator uses mathematical approximations to draw the radiation patterns. Here is the physics behind each mode:

#### 1. Isotropic Radiator
The isotropic radiator is a purely theoretical construct. It is a point source that radiates energy with perfectly uniform intensity in all 3D directions, creating a perfect sphere. While physically impossible to build, it serves as the baseline reference against which all real antennas are measured (hence the unit dBi, or decibels relative to isotropic).
* **Gain Equation:** 
  $$G(\theta) = 1$$

#### 2. Half-Wave Dipole
The simplest practical antenna, consisting of two conductive elements. In the azimuth plane (visualized here), it produces a classic "figure-eight" pattern. It has strong directivity broadside to the wire, but zero radiation directly off the tips (the nulls).
* **Gain Equation:**
  $$G(\theta) = \left| \frac{\cos\left(\frac{\pi}{2} \cos(\theta - \theta_{scan})\right)}{\sin(\theta - \theta_{scan})} \right|$$

#### 3. Horn Antenna
Commonly used as a feed horn for larger parabolic dishes or for short-range calibration radars. It flares out like a megaphone, providing a highly directive beam with practically zero sidelobe interference. We approximate this in the simulator using a Gaussian distribution based on the aperture's beamwidth ($\sigma$).
* **Gain Equation:**
  $$G(\theta) \approx \exp\left(-\frac{\theta^2}{2\sigma^2}\right)$$

#### 4. Parabolic Reflector
This is the classic "dish" radar. By placing a feed horn at the focal point of a parabolic dish, spherical waves are transformed into flat plane waves, creating a highly focused "pencil beam." The pattern can be modeled using a Sinc function, where $a$ is the aperture size. As you increase the aperture in the simulator, notice how the main beam narrows (higher resolution) but sidelobes become more pronounced.
* **Gain Equation:**
  $$G(\theta) \approx \left| \frac{\sin(\pi a \sin\theta)}{\pi a \sin\theta} \right|$$

#### 5. Phased Array
Instead of physically moving a dish on a mechanical gimbal, phased arrays use a stationary grid of individual radiating elements ($N$). By applying a slight electronic delay (phase shift, $\phi$) to the signal at each element, the resulting wave interference pattern can electronically steer the beam at near-light speeds. The pattern is determined by the Array Factor ($AF$), where $d$ is the distance between elements in wavelengths ($\lambda$). If $d > 0.5\lambda$, you will see massive, unwanted secondary beams called **Grating Lobes**.
* **Array Factor Equation:**
  $$AF = \left| \frac{\sin\left(N \frac{\psi}{2}\right)}{N \sin\left(\frac{\psi}{2}\right)} \right|$$
  *(Where $\psi = 2\pi d \sin(\theta) + \phi$)*

Learn more about how array factor corresponds to gain in the "[Connecting Array Factor to Gain](#connecting-array-factor-to-gain)" section found below.

#### 6. Yagi-Uda
Commonly recognized as standard rooftop television antennas, Yagi-Uda arrays use a driven element surrounded by parasitic reflectors and directors. This creates a highly directional "end-fire" pattern with a strong forward lobe and very little backlobe radiation.
* **Gain Equation:**
  $$G(\theta) \approx \cos^a(\theta)$$

---

## Connecting to the Radar Equation

Visualizing these radiation patterns is not just an academic exercise—it is fundamental to determining if a radar can actually detect a target. This relationship is defined by the standard **Radar Equation**, which calculates the power received ($P_r$) back from a target:

$$P_r = \frac{P_t G_t G_r \lambda^2 \sigma}{(4\pi)^3 R^4}$$

Where:
* $P_t$ = Transmit power
* $G_t$ = Gain of the transmitting antenna
* $G_r$ = Gain of the receiving antenna (usually the same as $G_t$)
* $\lambda$ = Wavelength
* $\sigma$ = Radar Cross Section (RCS) of the target
* $R$ = Range (distance to target)

### Where the Simulator Fits In
In introductory textbooks, $G_t$ and $G_r$ are often treated as static numbers (e.g., "The antenna has a gain of 1000"). However, **Gain is actually a function of the angle $\theta$**, which is exactly what our simulator calculates: $G(\theta)$. 

If a target is perfectly aligned with the red dashed boresight line in the simulator, the radar applies its maximum possible gain ($G_{max}$). But if the target is slightly off-center—perhaps sitting in a null between the main lobe and a sidelobe—the value of $G$ drops to near zero. 

Because Gain appears twice in the radar equation for a monostatic radar (once for transmitting, once for receiving, effectively squaring the gain: $G^2$), even a small drop in the radiation pattern curve visualized in this app results in an exponential loss of received power, completely blinding the radar to that specific physical coordinate.

## Connecting Array Factor to Gain

In the tutorial, the Array Factor ($AF$) was presented almost as if it *were* the total gain equation for the phased array. However, in reality, the $AF$ is only half of the story. 

The relationship between the Array Factor and the final total Gain of a physical array is governed by a fundamental concept called the **Principle of Pattern Multiplication**.

Here is how they relate and determine the final gain equation.

### The Principle of Pattern Multiplication

In a real phased array, you aren't building a grid out of theoretical, perfect "isotropic" point sources. You are building it out of physical antennas—like an array of tiny dipoles, patch antennas, or small horns. 

The Principle of Pattern Multiplication states that the total radiation pattern (the overall Gain) of an array is the product of the **Element Pattern** and the **Array Factor**.

$$G_{total}(\theta, \phi) = E(\theta, \phi) \times AF(\theta, \phi)$$

#### 1. The Element Pattern: $E(\theta, \phi)$
This is the baseline radiation pattern of **just one** individual antenna element in your array, pretending the rest of the array doesn't exist. 
* If your array is made of isotropic radiators, $E(\theta, \phi) = 1$.
* If your array is made of vertical dipoles, $E(\theta) = \left| \frac{\cos\left(\frac{\pi}{2} \cos\theta\right)}{\sin\theta} \right|$.

#### 2. The Array Factor: $AF(\theta, \phi)$
This is the "interference pattern" equation we used in the simulator. The $AF$ mathematically assumes that every single element in the array is a perfect, identical, isotropic point source. 

The $AF$ only cares about three things:
1. The physical geometry (how many elements $N$, and their spacing $d$).
2. The frequency/wavelength of the signal.
3. The electronic phase shift ($\phi$) applied to steer the beam. 

$$AF = \left| \frac{\sin\left(N \frac{\psi}{2}\right)}{N \sin\left(\frac{\psi}{2}\right)} \right|$$

### How They Work Together

Think of the **Element Pattern** as a spotlight. It represents the absolute maximum boundary of where energy *can* go based on the physical hardware you built.

Think of the **Array Factor** as a highly complex, steerable stencil or filter placed in front of that spotlight. 

When you multiply them together, they shape the final beam :
* **Nulls dominate:** If the Array Factor has a null (value of $0$) at 45 degrees due to destructive interference, the total gain is $0$, regardless of how strongly the individual element wants to radiate in that direction. 
* **Element limits apply:** Conversely, if you try to electronically steer the Array Factor's main beam to 90 degrees, but your individual element pattern has a null at 90 degrees, your total array gain will be $0$. You cannot steer a beam where the individual elements cannot physically radiate!

### In the Context of the Simulator
If you look closely at the React code, you can actually see Pattern Multiplication hiding in the math:

```javascript
// From the Phased Array block:
const arrayFactor = Math.abs(Math.sin((elements * psi) / 2) / (elements * Math.sin(psi / 2)));
return arrayFactor * elFactor;
```

In the simulator, `elFactor = Math.cos(el)` acts as our **Element Pattern**. The code calculates the pure **Array Factor**, and then multiplies it by the element pattern to return the final normalized **Gain**.