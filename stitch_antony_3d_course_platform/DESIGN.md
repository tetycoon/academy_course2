---
name: Lumina Academic
colors:
  surface: '#f7f9fb'
  surface-dim: '#d8dadc'
  surface-bright: '#f7f9fb'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f4f6'
  surface-container: '#eceef0'
  surface-container-high: '#e6e8ea'
  surface-container-highest: '#e0e3e5'
  on-surface: '#191c1e'
  on-surface-variant: '#434655'
  inverse-surface: '#2d3133'
  inverse-on-surface: '#eff1f3'
  outline: '#737686'
  outline-variant: '#c3c6d7'
  surface-tint: '#0053db'
  primary: '#004ac6'
  on-primary: '#ffffff'
  primary-container: '#2563eb'
  on-primary-container: '#eeefff'
  inverse-primary: '#b4c5ff'
  secondary: '#00687a'
  on-secondary: '#ffffff'
  secondary-container: '#57dffe'
  on-secondary-container: '#006172'
  tertiary: '#6a1edb'
  on-tertiary: '#ffffff'
  tertiary-container: '#8343f4'
  on-tertiary-container: '#f7edff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dbe1ff'
  primary-fixed-dim: '#b4c5ff'
  on-primary-fixed: '#00174b'
  on-primary-fixed-variant: '#003ea8'
  secondary-fixed: '#acedff'
  secondary-fixed-dim: '#4cd7f6'
  on-secondary-fixed: '#001f26'
  on-secondary-fixed-variant: '#004e5c'
  tertiary-fixed: '#eaddff'
  tertiary-fixed-dim: '#d2bbff'
  on-tertiary-fixed: '#25005a'
  on-tertiary-fixed-variant: '#5a00c6'
  background: '#f7f9fb'
  on-background: '#191c1e'
  surface-variant: '#e0e3e5'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '800'
    lineHeight: '1.1'
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Inter
    fontSize: 36px
    fontWeight: '800'
    lineHeight: '1.2'
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: '1.2'
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '700'
    lineHeight: '1.3'
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: '1.6'
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.5'
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: '1'
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: '1'
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  unit: 8px
  container-max: 1280px
  gutter: 24px
  margin-desktop: 64px
  margin-mobile: 20px
  section-gap: 120px
---

## Brand & Style

The design system is engineered for a high-end EdTech ecosystem that balances academic authority with cutting-edge technological prowess. The target audience comprises ambitious professionals and students seeking a premium, distraction-free learning environment.

The visual style is **Corporate Modern** infused with **Glassmorphism**. It prioritizes clarity through generous whitespace ("breathability") and high-trust signals. The interface should feel like a sophisticated digital campus: airy, structured, and forward-thinking. To achieve this, use semi-transparent surfaces, subtle background blurs, and layered 3D assets that appear to float within the UI.

## Colors

The palette centers on "Digital Blue," a high-energy primary color that signifies reliability and intelligence. 

- **Primary:** Use for main actions, active states, and brand markers.
- **Accents:** Cyan and Violet are reserved for interactive gradients, progress indicators, and category-specific accents (e.g., STEM vs. Humanities).
- **Gradients:** Apply linear gradients (135°) transitioning from Primary to Cyan or Primary to Violet to represent "growth" or "completion" states.
- **Surface:** Use a soft neutral (#F8FAFC) for container backgrounds to differentiate from the pure white (#FFFFFF) page background.

## Typography

This design system utilizes **Inter** exclusively to maintain a systematic, utilitarian aesthetic that remains highly legible at all scales.

- **Headlines:** Use Bold (700) or ExtraBold (800) weights with slightly tightened letter spacing to create an authoritative, "editorial" feel for course titles and section headers.
- **Body:** Stick to Regular (400) for long-form reading (lesson content) to reduce eye strain. Use a generous 1.6 line-height for optimal readability.
- **Labels:** Use Medium (500) or SemiBold (600) for navigation, buttons, and metadata chips.

## Layout & Spacing

The layout philosophy follows a **Fixed Grid** model on desktop to maintain a high-end, gallery-like feel. 

- **Grid:** A 12-column system with 24px gutters.
- **Rhythm:** Use an 8px base unit. Section vertical spacing should be aggressive (96px to 120px) to give 3D course illustrations and glassmorphic cards room to breathe.
- **Adaptive Rules:** On mobile, margins shrink to 20px, and section gaps reduce to 64px. Multi-column course grids reflow to a single column while maintaining the established card aspect ratios.

## Elevation & Depth

Depth is communicated through **Glassmorphism** and **Ambient Shadows** rather than stark borders.

1.  **Level 0 (Base):** Pure White (#FFFFFF).
2.  **Level 1 (Sub-surface):** Soft Gray (#F8FAFC) used for background sections to group content.
3.  **Level 2 (Cards):** White background with 60% opacity, a 16px backdrop-blur, and a subtle 1px white border (inner glow).
4.  **Shadows:** Use extra-diffused shadows for floating elements. 
    *   *Shadow-MD:* `0 12px 30px -10px rgba(37, 99, 235, 0.08)`
    *   *Shadow-LG:* `0 20px 50px -15px rgba(15, 23, 42, 0.12)`

## Shapes

The shape language is "Sophisticated Softness." We use a generous scale to evoke a friendly yet professional tech atmosphere.

- **Standard Elements (Inputs/Buttons):** 0.5rem (8px).
- **Cards/Containers:** `rounded-lg` (16px).
- **Feature Blocks/Large Sections:** `rounded-xl` (24px to 32px).
- **Icons:** Encapsulate in "Squircle" shapes rather than perfect circles to maintain the high-end tech aesthetic.

## Components

- **Buttons:** Primary buttons use a solid Digital Blue with a subtle gradient hover state. Large padding (16px 32px) and SemiBold typography. Secondary buttons use the Glassmorphic style (blurred background, thin border).
- **Course Cards:** Must feature a 16px corner radius. Image at the top, followed by a "Cyan-to-Blue" progress bar for enrolled courses. Apply a soft shadow on hover to "lift" the card toward the user.
- **Input Fields:** Use the Sub-surface color (#F8FAFC) as the fill. On focus, the border transitions to Digital Blue with a soft blue outer glow (3px spread).
- **Chips/Badges:** Use a 10% opacity version of the accent colors (Cyan/Violet) with full-saturation text for categorized labels (e.g., "New," "Bestseller").
- **Progress Indicators:** Use the Primary-to-Cyan gradient. For step-based progress, use "connected dots" with high-contrast active states.
- **3D Hero Assets:** Integrate high-quality 3D icons (e.g., floating books, abstract geometric tech shapes) with soft shadows that cast onto the UI layers below, reinforcing the depth model.