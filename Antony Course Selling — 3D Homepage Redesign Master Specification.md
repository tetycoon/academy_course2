# Antony Course Selling
# 3D Homepage Redesign — Master Specification

**Document Type:** Frontend Design + Implementation Specification  
**Scope:** `apps/web` homepage and supporting frontend 3D/motion system  
**Backend:** DO NOT MODIFY  
**Theme:** Light / Premium / Futuristic Education  
**Primary Experience:** Scroll-driven 3D storytelling  
**Architecture:** React 19 + Vite + React Three Fiber + Three.js + GSAP/ScrollTrigger + Tailwind  
**Status:** Master source of truth for redesign

---

# 1. OBJECTIVE

Redesign the Antony Course Selling homepage into a premium, highly polished, scroll-driven 3D education experience.

The website should preserve the existing course-selling information architecture and business functionality while transforming the visual experience.

The final result must feel like:

> A premium education platform with cinematic 3D storytelling — not a generic Three.js demo.

The visual structure should retain the usability and familiarity of platforms such as GUVI/Udemy while introducing a unique 3D learning journey.

The homepage is the primary opportunity to differentiate Antony Course Selling.

---

# 2. NON-NEGOTIABLE PROJECT RULES

## 2.1 Backend must remain unchanged

DO NOT modify:

- `apps/api`
- NestJS modules
- Prisma schema
- Prisma migrations
- authentication APIs
- OTP logic
- payment logic
- Razorpay integration
- enrollment logic
- certificate generation
- notifications
- Redis queues
- email/WhatsApp functionality
- upload APIs
- database relationships

The redesign is frontend-focused.

---

## 2.2 Existing frontend functionality must remain working

Do not break:

- routing
- React Query
- Axios
- customer authentication
- admin authentication
- enrollment
- checkout
- payment
- course listing
- course detail
- certificate verification
- portal
- admin dashboard
- API integrations
- existing SEO behavior
- existing media URL handling

The redesign must be an enhancement, not a rewrite of business logic.

---

# 3. CURRENT FRONTEND ARCHITECTURE

Existing important structure:

```text
apps/web/src/

components/
├── layout/
├── home/
├── ui/
├── admin/
├── portal/
├── payment/
├── enroll/
├── notifications/
├── auth/
├── motion/
└── three/

pages/
├── Home
├── Courses
├── CourseDetail
├── Checkout
├── Login
├── PortalLogin
├── CertificateVerify
├── NotFound
├── Admin*
├── payment/
└── portal/

scenes/
├── AvatarScene
├── CourseScene
├── CertificateScene
├── LoginScene
└── lazy-scenes.ts

hooks/
├── use-device-capabilities
├── use-reduced-motion
├── use-mouse-parallax
├── use-scroll-progress
└── existing application hooks

styles/
├── tokens.css
└── globals.css
```

Existing 3D/motion components:

```text
Scene3D
ThreeCanvas
StaticVisuals
LearnerConstellation
CourseShowcase
Certificate3D
Pedestal
GlowOrb
FloatingObject
ParticleField

Reveal
Stagger
Parallax
ScrollReveal
Scroll3D
ScrollProgress
CountUp
MagneticButton
MouseParallax
TiltCard
PageTransition
```

Reuse and improve these components where possible.

Do not duplicate functionality unnecessarily.

---

# 4. DESIGN PHILOSOPHY

The redesign must follow these principles:

1. Light theme only.
2. Premium education brand.
3. 3D is used for storytelling, not decoration.
4. Scroll controls the cinematic journey.
5. Camera movement is more important than object spinning.
6. UI remains readable and accessible.
7. 3D progressively enhances the normal website.
8. Mobile receives a lighter version.
9. Admin and operational pages remain primarily 2D.
10. No excessive neon.
11. No excessive glassmorphism.
12. No random floating objects.
13. No unnecessary WebGL everywhere.
14. No visual effect should interfere with course discovery or conversion.

---

# 5. BRAND COLOR SYSTEM

The existing color system is authoritative.

DO NOT replace the existing brand colors.

## 5.1 Core colors

```text
Primary:
#2563EB

Primary Strong:
#1D4ED8

Secondary:
#7C3AED

Accent Cyan:
#06B6D4

Accent Pink:
#EC4899
```

---

# 6. BRAND RAMP

Use the existing brand ramp:

```text
brand-50:
#eff6ff

brand-100:
#dbeafe

brand-200:
#bfdbfe

brand-300:
#93c5fd

brand-400:
#60a5fa

brand-500:
#3b82f6

brand-600:
#2563eb

brand-700:
#1d4ed8

brand-800:
#1e40af

brand-900:
#1e3a8a

brand-950:
#172554
```

`brand-600` / `#2563EB` is the primary brand anchor.

Do not change this anchor.

---

# 7. LIGHT SURFACE SYSTEM

The entire public website must remain light.

```text
Canvas:
#FFFFFF

Subtle:
#F8FAFC

Muted:
#F5F7FB

Brand Tint:
#EEF2FF

Violet Tint:
#F5F3FF

Cyan Tint:
#ECFEFF

Pink Tint:
#FDF2F8
```

DO NOT introduce a dark website-wide theme.

Dark colors may only appear inside controlled 3D objects, media previews, code screens, or small contrast areas when visually necessary.

The overall page background must remain light.

---

# 8. TEXT SYSTEM

```text
Strong:
#111827

Default:
#1E293B

Soft:
#475569

Muted:
#64748B
```

Use strong contrast.

Headings should primarily use:

```text
#111827
```

Supporting content:

```text
#475569
```

Secondary metadata:

```text
#64748B
```

Do not use light-gray text that becomes difficult to read.

---

# 9. STATUS COLORS

Preserve:

```text
Success:
#22C55E

Warning:
#F59E0B

Danger:
#EF4444

Info:
#38BDF8
```

Do not replace these with brand gradients.

Status colors must remain semantically consistent.

---

# 10. GRADIENT SYSTEM

## Primary Brand Gradient

```css
linear-gradient(
  135deg,
  #2563EB 0%,
  #7C3AED 55%,
  #06B6D4 100%
)
```

Use for:

- hero highlights
- CTA emphasis
- 3D object lighting
- selected states
- progress
- decorative energy
- important visual moments

Do not use the gradient everywhere.

---

## Violet → Pink

```css
linear-gradient(
  135deg,
  #7C3AED,
  #EC4899
)
```

Use sparingly for:

- achievement
- certification
- special badges
- micro accents

---

## Blue → Cyan

```css
linear-gradient(
  135deg,
  #2563EB,
  #06B6D4
)
```

Use for:

- learning
- technology
- progress
- information
- course-related visual elements

---

# 11. AURORA BACKGROUND

Create subtle white-background aurora/mesh gradients.

Example concept:

```text
white canvas
+
very soft blue radial glow
+
very soft violet radial glow
+
very soft cyan radial glow
```

The effect must remain subtle.

Target visual result:

```text
Premium white
     +
soft color atmosphere
     +
clean typography
     +
3D objects
```

NOT:

```text
bright neon background
```

The page must remain predominantly white.

---

# 12. BORDERS

Existing border system:

```text
Hairline:
rgb(15 23 42 / 6%)

Subtle:
rgb(15 23 42 / 8%)

Strong:
rgb(15 23 42 / 12%)
```

Use these consistently.

Avoid heavy dark borders.

---

# 13. GLASS SYSTEM

Existing glass system:

```text
background:
rgba(255,255,255,.78)

strong:
rgba(255,255,255,.92)

blur:
18px
```

Glass should be used selectively.

Use it for:

- floating course cards
- navigation
- badges
- overlay panels
- 3D scene UI
- featured course panels

Do not make every section glass.

---

# 14. BORDER RADIUS

Existing radius scale:

```text
10px
12px
14px
16px
18px
20px
24px
28px
32px
```

Recommended:

```text
Buttons:
12–14px

Cards:
18–24px

Hero floating panels:
20–28px

Large feature surfaces:
28–32px
```

Avoid excessive pill-shaped UI.

---

# 15. MAIN CONCEPT

## "THE LEARNING UNIVERSE"

The homepage should feel like one continuous 3D environment.

The user scrolls through:

```text
HERO
  ↓
LEARNING CORE
  ↓
COURSE UNIVERSE
  ↓
FEATURED COURSE
  ↓
CATEGORIES
  ↓
LEARNING JOURNEY
  ↓
TRAINERS
  ↓
STUDENT SUCCESS
  ↓
ACHIEVEMENT
  ↓
CERTIFICATE
  ↓
FINAL CTA
```

The sections should feel visually connected.

The camera should travel through the story.

---

# 16. IMPORTANT 3D RULE

Do NOT create separate disconnected 3D scenes for every section.

Use one coordinated homepage experience.

Conceptually:

```text
HomeExperience
│
├── SceneController
├── CameraRig
├── LearningCore
├── CourseUniverse
├── FeaturedCourse
├── CategoryWorld
├── LearningPath
├── TrainerWorld
├── Achievement
├── Certificate
└── FinalCore
```

The camera moves through the environment.

---

# 17. HOMEPAGE SCENE TIMELINE

Use approximately 10 major scenes.

```text
SCENE 01
Hero / Learning Core

SCENE 02
Enter Learning Core

SCENE 03
Course Universe

SCENE 04
Featured Course

SCENE 05
Category Worlds

SCENE 06
Learning Journey

SCENE 07
Expert Trainers

SCENE 08
Student Achievement

SCENE 09
Certificate Reveal

SCENE 10
Final CTA / Return to Core
```

---

# 18. SCENE 01 — HERO

## Objective

Immediately communicate:

- education
- technology
- premium quality
- course discovery
- Antony brand

The first viewport must be visually impressive but not confusing.

---

## Hero layout

```text
------------------------------------------------------
NAVBAR

ANTONY
Courses
Categories
Trainers
About
Login
[Explore Courses]

------------------------------------------------------

MASTER YOUR
FUTURE WITH
BETTER LEARNING

Learn practical skills from
industry experts and build
real-world confidence.

[ Explore Courses ]
[ How It Works ]

                         3D LEARNING CORE

                              ◉
                         /    |    \
                      course course course

------------------------------------------------------
              SCROLL TO EXPLORE ↓
------------------------------------------------------
```

---

# 19. HERO 3D OBJECT — LEARNING CORE

Create a unique central 3D object.

Do NOT use a generic globe.

The Learning Core should contain:

```text
transparent glass sphere
+
internal blue/violet/cyan energy
+
small learning objects
+
soft particles
+
subtle course cards
+
light refraction
+
soft shadow
```

Visual identity:

```text
white environment
blue/cyan/violet energy
glass
soft shadow
premium materials
```

---

# 20. HERO START FRAME

At initial load:

```text
Learning Core:

scale: 0.65
opacity: 0
rotation: -20deg
x: +100px
y: +20px
z: -100px

blur:
10px

glow:
low

particles:
hidden
```

HTML:

```text
heading:
opacity 0
y +50px

paragraph:
opacity 0
y +35px

buttons:
opacity 0
y +25px
```

---

# 21. HERO END FRAME

After entrance:

```text
Learning Core:

scale: 1
opacity: 1
rotation: 0deg
x: 0
y: 0
z: 0

blur:
0

glow:
medium
```

HTML:

```text
heading:
opacity 1
y 0

paragraph:
opacity 1
y 0

buttons:
opacity 1
y 0
```

Duration:

```text
1200–1600ms
```

Use smooth easing.

---

# 22. HERO IDLE ANIMATION

After entrance:

```text
Core:
slow floating

rotation:
very subtle

particles:
slow movement

internal energy:
breathing glow

course objects:
slow orbital movement
```

Do not continuously spin the entire object quickly.

Target:

```text
calm
premium
alive
```

---

# 23. HERO MOUSE PARALLAX

Desktop only.

Mouse movement should influence:

```text
camera rotation
core rotation
small course objects
light position
```

Maximum:

```text
camera X:
±4°

camera Y:
±6°

object:
±8px
```

Never allow extreme movement.

---

# 24. SCENE 02 — ENTER THE LEARNING CORE

When the user scrolls:

The camera moves toward the Learning Core.

The page should not immediately jump to a new section.

Instead:

```text
Core
↓
camera approaches
↓
core expands
↓
glass shell separates
↓
camera passes through
↓
course universe appears
```

This is the first major cinematic moment.

---

# 25. SCENE 02 START FRAME

```text
camera:
normal hero position

core:
scale 1

course cards:
subtle

text:
visible
```

---

# 26. SCENE 02 END FRAME

```text
camera:
forward

core:
scale 2.5+

shell:
opacity decreases

internal energy:
increases

particles:
increase

course objects:
enter foreground
```

The transition must feel continuous.

---

# 27. SCENE 03 — COURSE UNIVERSE

After entering the core, reveal the course ecosystem.

Example:

```text
                     React

                      ○

          Python ○         ○ Node


                  COURSE
                 UNIVERSE

          Java ○           ○ UI/UX

                      ○

                    Data
```

Use real course data where available.

Do not hard-code fake course names if API data exists.

---

# 28. COURSE OBJECT DESIGN

Course cards:

```text
white glass
soft shadow
18–24px radius
thin border
brand gradient highlight
course image
title
trainer
rating
price
```

Add subtle 3D depth:

```text
translateZ
tilt
shadow
lighting
```

The UI remains HTML/React.

Three.js provides the environmental depth.

---

# 29. COURSE CARD START FRAME

```text
opacity: 0
scale: 0.35
z: -500
rotation: random small value
```

---

# 30. COURSE CARD END FRAME

```text
opacity: 1
scale: 1
z: 0
rotation: natural
```

Stagger:

```text
0ms
100ms
200ms
300ms
400ms
```

---

# 31. SCENE 04 — FEATURED COURSE

Select the most important/featured course.

Bring it toward the camera.

Example:

```text
FEATURED COURSE

Full Stack Development

★★★★★ 4.9

48 Lessons
12 Modules
Certificate Included

[ Explore Course ]
```

The selected course card should become the hero object of this section.

---

# 32. COURSE CARD → LAPTOP TRANSFORMATION

This is a signature animation.

Start:

```text
course card
scale: 1
rotation: 0
z: 0
```

During scroll:

```text
scale: 1.15
rotationY: -8deg
z: +100
```

Then morph visually into:

```text
3D laptop
```

The laptop screen displays course content.

Do not fake the transformation with an abrupt component replacement.

Use coordinated:

```text
fade
scale
rotation
position
```

so the transition appears continuous.

---

# 33. 3D LAPTOP

Laptop should show:

```text
course thumbnail
lesson title
progress
play button
course metadata
```

The screen may use a slightly darker UI internally for visual contrast.

The overall website remains light.

---

# 34. LAPTOP START FRAME

```text
scale: 0.7
rotationY: -25°
rotationX: 8°
x: +120px
opacity: 0
```

---

# 35. LAPTOP END FRAME

```text
scale: 1
rotationY: -8°
rotationX: 2°
x: 0
opacity: 1
```

Idle:

```text
y:
0 → -8px → 0
```

Very subtle.

---

# 36. SCENE 05 — CATEGORY WORLDS

After the course showcase, pull the camera backward.

Reveal categories.

Recommended categories:

```text
Development
Design
Business
Data
Marketing
Technology
```

Use real categories from API data when available.

---

# 37. CATEGORY 3D VISUALS

Each category gets an abstract visual.

Examples:

```text
Development:
code blocks / nodes

Design:
geometric prism / design shapes

Data:
data nodes / cylinders

Business:
abstract growth structure

Marketing:
communication particles

Technology:
connected geometric network
```

Do not create huge logos.

Keep objects abstract and premium.

---

# 38. CATEGORY START FRAME

```text
scale: 0.6
opacity: 0
y: +50
z: -200
```

---

# 39. CATEGORY END FRAME

```text
scale: 1
opacity: 1
y: 0
z: 0
```

Use staggered entrances.

---

# 40. SCENE 06 — LEARNING JOURNEY

Turn the existing `LearningJourney` into a 3D scroll timeline.

The journey:

```text
LEARN
  ↓
PRACTICE
  ↓
BUILD
  ↓
CERTIFY
```

Create a glowing path.

As the user scrolls, the camera travels along it.

---

# 41. LEARNING JOURNEY VISUAL

```text
                         CERTIFY
                            ◉
                           /
                          /
                    BUILD ◉
                         /
                        /
                PRACTICE ◉
                      /
                     /
                LEARN ◉
```

The path should use:

```text
#2563EB
#7C3AED
#06B6D4
```

with soft glow.

---

# 42. LEARNING JOURNEY SCROLL

At each stage:

```text
stage enters
↓
icon activates
↓
path lights up
↓
text appears
↓
camera advances
```

The active stage should be obvious.

---

# 43. SCENE 07 — TRAINERS

Transition from "Build" into expert guidance.

Show 3–5 trainer cards.

Use:

```text
portrait
name
role
experience
course count
```

Cards are mostly HTML.

3D effects:

```text
depth
tilt
shadow
light
parallax
```

Avoid heavy WebGL portraits.

---

# 44. TRAINER CARD HOVER

Normal:

```text
rotationX: 0
rotationY: 0
z: 0
```

Hover:

```text
rotationX: -3°
rotationY: 5°
z: +20px
shadow: stronger
```

Add a subtle gradient light following the pointer.

---

# 45. SCENE 08 — STUDENT ACHIEVEMENT

Transition from learning into achievement.

Visual sequence:

```text
progress
↓
completion
↓
achievement badge
```

Show:

```text
Course Progress
78%

Lessons Completed
Achievements
Certificates
```

The visual language should become more celebratory.

Use pink sparingly here.

---

# 46. ACHIEVEMENT BADGE

Use:

```text
blue
violet
cyan
small pink highlight
```

The badge can be metallic/glass.

Do not make it gold unless necessary.

The Antony brand should remain blue/violet/cyan.

---

# 47. ACHIEVEMENT START FRAME

```text
badge:
scale: 0.2
rotationY: -180°
opacity: 0
z: -300
```

---

# 48. ACHIEVEMENT END FRAME

```text
scale: 1
rotationY: 0°
opacity: 1
z: 0
```

Then:

```text
small particle burst
soft glow
```

No excessive fireworks.

---

# 49. SCENE 09 — CERTIFICATE

This is the major emotional climax.

Use the existing:

```text
Certificate3D
```

and improve it into a premium certificate reveal.

---

# 50. CERTIFICATE START FRAME

```text
certificate:
scale: 0.35
rotateY: -90°
opacity: 0
z: -500
```

---

# 51. CERTIFICATE END FRAME

```text
certificate:
scale: 1
rotateY: 0°
opacity: 1
z: 0
```

Add:

```text
blue/cyan rim light
soft shadow
subtle particles
very subtle glow
```

Then reveal:

```text
COURSE COMPLETED

[ Download Certificate ]
[ Verify Certificate ]
```

Use the real certificate functionality.

Do not create fake certificate data.

---

# 52. SCENE 10 — FINAL CTA

After the certificate:

All visual elements should slowly return toward the Learning Core.

Concept:

```text
Course
   \
Category
   \
Achievement → LEARNING CORE
   /
Certificate
   /
Trainer
```

Everything converges.

Then show:

```text
YOUR NEXT SKILL
STARTS HERE.

Build skills.
Build confidence.
Build your future.

[ Explore Courses ]
```

---

# 53. FINAL CTA START FRAME

```text
core:
scale: 0.6

CTA:
opacity: 0
y: +50

background:
soft white
```

---

# 54. FINAL CTA END FRAME

```text
core:
scale: 1

CTA:
opacity: 1
y: 0

gradient:
subtle
```

The final visual should feel calm and confident.

---

# 55. NAVIGATION DESIGN

The navbar must remain clean.

Initial:

```text
transparent / white
```

After scrolling:

```text
rgba(255,255,255,.78)
backdrop-filter: blur(18px)
border: rgba(15,23,42,.08)
```

Use:

```text
logo
Courses
Categories
Trainers
About
Login
Explore Courses
```

Do not overload the navbar.

---

# 56. SCROLL INDICATOR

Use a small scroll indicator.

Example:

```text
      SCROLL TO EXPLORE

             ↓
```

Animate the arrow subtly.

After scrolling past hero, hide it.

---

# 57. SECTION HEADINGS

Use large, modern typography.

Example:

```text
EXPLORE YOUR
LEARNING PATH
```

Use gradient text only for selected words.

Do not gradient every heading.

Recommended:

```text
normal:
#111827

highlight:
brand gradient
```

---

# 58. TYPOGRAPHY

Use the existing project typography unless a better already-installed font exists.

Prioritize:

```text
large
bold
clean
high contrast
tight heading rhythm
```

Hero:

```text
clamp(48px, 7vw, 96px)
```

Do not allow excessively large text on mobile.

---

# 59. COURSE SECTION UI

Even inside the 3D experience, users must clearly see:

```text
course title
course image
trainer
rating
duration
price
discount
CTA
```

3D must never hide conversion information.

---

# 60. CTA RULE

Primary CTA:

```text
Explore Courses
```

or context-specific:

```text
View Course
Enroll Now
Start Learning
```

Primary button:

```text
#2563EB
```

Hover:

```text
#1D4ED8
```

Add subtle elevation.

Do not make CTA buttons neon.

---

# 61. MICRO-INTERACTION SYSTEM

Buttons:

```text
hover:
translateY(-2px)

active:
translateY(0)

duration:
180–220ms
```

Cards:

```text
hover:
translateY(-5px)
small tilt
shadow increase
```

Links:

```text
color transition
150–200ms
```

Do not use exaggerated spring animations everywhere.

---

# 62. SCROLL ANIMATION PRINCIPLE

The scroll should control:

```text
camera position
camera rotation
3D object position
3D object rotation
object scale
opacity
light intensity
HTML content position
section progress
```

Use normalized scroll progress:

```text
0 → 1
```

for each scene.

---

# 63. CAMERA ANIMATION

Camera movement should be smooth.

Never make camera jumps.

Use:

```text
lerp
damping
GSAP interpolation
```

Recommended:

```text
camera position:
smooth

camera rotation:
smooth

FOV:
mostly constant
```

Do not constantly modify FOV.

---

# 64. GSAP / SCROLLTRIGGER

Use GSAP ScrollTrigger for major cinematic timelines.

Concept:

```text
scroll progress
        ↓
Scene timeline
        ↓
camera
        ↓
3D objects
        ↓
HTML overlays
```

Do not create dozens of independent scroll listeners.

Use a centralized scroll controller.

---

# 65. SCROLL PROGRESS ARCHITECTURE

Recommended conceptual structure:

```text
HomeExperience
│
├── ScrollController
│
├── SceneController
│
├── CameraRig
│
├── HeroScene
│
├── CourseScene
│
├── CategoryScene
│
├── JourneyScene
│
├── AchievementScene
│
└── CertificateScene
```

The controller maps:

```text
0.00–0.10
Hero

0.10–0.20
Core transition

0.20–0.35
Course Universe

0.35–0.45
Featured Course

0.45–0.57
Categories

0.57–0.70
Learning Journey

0.70–0.78
Trainers

0.78–0.88
Achievement

0.88–0.96
Certificate

0.96–1.00
Final CTA
```

These ranges are starting values, not hard requirements.

Tune them visually.

---

# 66. 3D MATERIALS

Use realistic but lightweight materials.

Recommended:

```text
MeshPhysicalMaterial
MeshStandardMaterial
```

Use:

```text
metalness
roughness
transmission
clearcoat
```

carefully.

Avoid expensive transparent materials everywhere.

---

# 67. 3D LIGHTING

Use:

```text
soft environment light
key light
rim light
subtle colored lights
```

Primary light colors:

```text
blue
cyan
violet
```

Avoid strong colored shadows.

The objects must remain readable against white.

---

# 68. 3D SHADOWS

Use soft shadows.

Do not enable expensive shadow casting for every object.

Prioritize:

```text
Learning Core
Laptop
Certificate
Featured objects
```

Use CSS shadows for ordinary cards.

---

# 69. PARTICLES

Use `ParticleField`.

Desktop:

```text
100–300 particles
```

Medium:

```text
50–120
```

Low:

```text
disabled
```

Particles must be subtle.

They should look like atmosphere, not stars covering the screen.

---

# 70. WEBGL PERFORMANCE TIERS

Existing `use-device-capabilities` must remain authoritative.

## HIGH

Enable:

```text
full 3D
particles
lighting
depth
mouse parallax
camera animation
```

## MEDIUM

Enable:

```text
simplified 3D
reduced particles
reduced lighting
limited effects
```

## LOW

Use:

```text
CSS visual
static 3D render
light parallax
```

Do not force WebGL.

---

# 71. REDUCED MOTION

If:

```text
prefers-reduced-motion: reduce
```

then:

```text
disable continuous rotation
disable particle movement
disable aggressive parallax
disable camera cinematic movement
disable long transitions
```

Use:

```text
simple fade
small transform
instant state changes
```

The content must remain fully usable.

---

# 72. MOBILE DESIGN

Mobile is NOT desktop shrunk down.

Create a dedicated mobile composition.

Desktop:

```text
full cinematic 3D
```

Tablet:

```text
reduced 3D
```

Mobile:

```text
3D-style visual
+
light WebGL
+
CSS depth
+
simple scroll motion
```

---

# 73. MOBILE HERO

Recommended:

```text
3D Core
      ↓
headline
      ↓
description
      ↓
CTA
      ↓
course preview
```

Do not place huge 3D objects behind text.

Text must remain readable.

---

# 74. MOBILE 3D LIMITS

Mobile:

```text
particles:
0–60

major 3D objects:
1–3

shadow maps:
minimal

post-processing:
avoid unless extremely cheap

transparency:
limited
```

---

# 75. INITIAL BUNDLE

Three.js must NOT be part of the initial critical bundle if the current architecture supports lazy loading.

Maintain:

```text
lazy-loaded scenes
```

Use:

```text
React.lazy()
Suspense
```

for 3D compositions.

---

# 76. LOADING STRATEGY

The CSS/static visual must render first.

Then:

```text
static visual
      ↓
device capability check
      ↓
reduced-motion check
      ↓
WebGL check
      ↓
lazy-load 3D scene
      ↓
crossfade
```

Never show a blank screen while WebGL loads.

---

# 77. STATIC FALLBACK

`StaticVisuals` should represent the same composition as the WebGL scene.

For example:

```text
WebGL Learning Core
```

fallback:

```text
CSS/SVG/optimized image Learning Core
```

The fallback should not look broken.

---

# 78. ACCESSIBILITY

Ensure:

```text
semantic headings
keyboard navigation
focus states
ARIA labels
accessible buttons
alt text
reduced motion
sufficient contrast
```

3D must never become the only way to understand content.

---

# 79. SEO

All important homepage content must remain HTML.

Do not render important text only inside WebGL.

Search engines and screen readers should still see:

```text
hero heading
course titles
categories
trainer information
FAQ
CTA
```

---

# 80. DATA INTEGRATION

Use existing API hooks.

Do not duplicate course data.

Featured courses should come from:

```text
use-courses
```

Categories:

```text
use-categories
```

Trainers:

```text
use-trainers
```

Certificate information:

existing certificate hooks.

The 3D layer should consume application data.

---

# 81. ERROR HANDLING

If 3D fails:

```text
3D failure
↓
CSS fallback
↓
homepage continues normally
```

Never allow a WebGL exception to break the homepage.

---

# 82. ROUTING

Do not change existing routes.

Homepage:

```text
/
```

Courses:

```text
/courses
/courses/:slug
```

Checkout:

```text
/enroll/:slug
```

Portal:

```text
/portal/*
```

Admin:

```text
/admin/*
```

---

# 83. OTHER PAGES

The homepage receives the largest 3D investment.

Course detail:

```text
moderate 3D
```

Certificate:

```text
premium 3D
```

Login:

```text
light 3D
```

Checkout:

```text
minimal 3D
```

Payment:

```text
micro animations only
```

Portal:

```text
2.5D depth + subtle motion
```

Admin:

```text
mostly 2D
```

---

# 84. DO NOT MAKE ADMIN 3D

Admin needs:

```text
speed
clarity
tables
filters
forms
CRUD
bulk actions
```

Use only:

```text
depth
hover
small motion
glass
soft shadows
```

No WebGL scenes.

---

# 85. PERFORMANCE TARGETS

Target:

```text
60 FPS:
desktop capable devices

45–60 FPS:
medium devices

30+ FPS:
low devices where WebGL remains enabled
```

Prefer disabling effects over dropping the entire page performance.

---

# 86. ASSET OPTIMIZATION

3D models:

```text
.glb
```

Use:

```text
Draco compression
KTX2 textures where appropriate
optimized texture dimensions
```

Keep models lightweight.

Recommended targets:

```text
Hero model:
< 2–3 MB

Secondary model:
< 1 MB

Textures:
optimized
```

Do not load unnecessary models.

---

# 87. IMAGE OPTIMIZATION

Use:

```text
WebP
AVIF
responsive image sizes
lazy loading
```

Hero-critical imagery should be prioritized.

---

# 88. NO HEAVY POST-PROCESSING

Avoid excessive:

```text
bloom
depth of field
chromatic aberration
film grain
motion blur
```

These effects are often unnecessary for this brand.

If used, keep them extremely subtle and only on capable devices.

---

# 89. VISUAL HIERARCHY

Every viewport should have:

```text
1 primary message
1 primary visual
1 primary CTA
```

Do not create competing visual centers.

---

# 90. CONVERSION PRIORITY

3D is secondary to business goals.

The homepage must clearly communicate:

```text
What is Antony?
↓
What courses exist?
↓
Why trust Antony?
↓
Who teaches?
↓
What will I achieve?
↓
How do I enroll?
```

The user should never wonder what to click.

---

# 91. MOBILE CONVERSION PRIORITY

On mobile, prioritize:

```text
headline
course discovery
CTA
course information
pricing
trust
```

Reduce decorative 3D if it competes with content.

---

# 92. ANIMATION TIMING

Use consistent timing.

```text
Button:
180–220ms

Card hover:
220–300ms

UI reveal:
350–500ms

Section reveal:
500–800ms

3D object entrance:
900–1400ms

Hero entrance:
1200–1600ms

Certificate reveal:
1000–1400ms
```

Do not make every animation slow.

---

# 93. EASING

Preferred:

```text
ease-out
power2.out
power3.out
expo.out
```

For physical object movement:

```text
smooth damping
```

Avoid excessive bounce.

This is a premium brand, not a children's game interface.

---

# 94. VISUAL DEPTH

Use three levels:

## Level 1 — UI

```text
HTML
CSS
Tailwind
```

## Level 2 — 2.5D

```text
shadows
tilt
parallax
glass
```

## Level 3 — 3D

```text
Three.js
models
camera
lighting
```

Use Level 3 selectively.

---

# 95. DESIGN QUALITY BAR

The final result must NOT look like:

```text
generic SaaS
generic AI website
gaming website
Three.js demo
dark neon portfolio
```

It must look like:

```text
premium EdTech
+
modern product design
+
cinematic storytelling
+
trustworthy education
```

---

# 96. HOMEPAGE VISUAL STORY

The complete experience:

```text
                 ANTONY
                    │
                    ▼
           ┌────────────────┐
           │ LEARNING CORE  │
           │       ◉        │
           └───────┬────────┘
                   │
                   ▼
           COURSE UNIVERSE
                   │
                   ▼
           FEATURED COURSE
                   │
                   ▼
              3D LAPTOP
                   │
                   ▼
            CATEGORY WORLDS
                   │
                   ▼
           LEARNING JOURNEY
                   │
                   ▼
              TRAINERS
                   │
                   ▼
             ACHIEVEMENT
                   │
                   ▼
             CERTIFICATE
                   │
                   ▼
            LEARNING CORE
                   │
                   ▼
             FINAL CTA
```

This is the master visual narrative.

---

# 97. COMPONENT RESPONSIBILITIES

## `Scene3D`

Responsible for:

```text
WebGL initialization
fallback
device tier
reduced motion
loading state
error boundary
```

---

## `ThreeCanvas`

Responsible for:

```text
Canvas
camera
renderer
scene environment
```

---

## `CameraRig`

Responsible for:

```text
camera position
camera rotation
scroll interpolation
mouse parallax
damping
```

---

## `LearnerConstellation`

Responsible for:

```text
course universe
course positions
course orbit
course selection
```

---

## `CourseShowcase`

Responsible for:

```text
featured course
course → laptop transition
course preview
```

---

## `Certificate3D`

Responsible for:

```text
certificate model
certificate rotation
certificate reveal
certificate lighting
```

---

## `ParticleField`

Responsible for:

```text
ambient particles
performance tier
reduced motion
```

---

# 98. NEW COMPONENTS IF REQUIRED

Create only when necessary.

Potential:

```text
components/three/
├── LearningCore.tsx
├── CameraRig.tsx
├── CourseUniverse.tsx
├── CategoryWorld.tsx
├── LearningPath3D.tsx
├── Achievement3D.tsx
├── HomeSceneController.tsx
└── SceneLighting.tsx
```

Avoid unnecessary component proliferation.

---

# 99. HOMEPAGE STATE MACHINE

The homepage should conceptually have:

```text
HERO
CORE_ENTRY
COURSE_UNIVERSE
FEATURED_COURSE
CATEGORIES
LEARNING_PATH
TRAINERS
ACHIEVEMENT
CERTIFICATE
FINAL_CTA
```

Scroll determines the active state.

Do not create unrelated animation logic in every component.

---

# 100. ACCEPTANCE CRITERIA

The redesign is considered successful only if:

- [ ] Homepage remains fully functional.
- [ ] Existing APIs remain untouched.
- [ ] Existing routes remain intact.
- [ ] Existing course data is used.
- [ ] Existing CTA functionality remains intact.
- [ ] Light theme is preserved.
- [ ] Existing brand colors remain unchanged.
- [ ] Hero contains a distinctive Learning Core.
- [ ] Scroll drives the 3D camera journey.
- [ ] Course Universe appears through scroll.
- [ ] Featured course receives a cinematic presentation.
- [ ] Course → laptop transition feels continuous.
- [ ] Categories have visual depth.
- [ ] Learning Journey is scroll-driven.
- [ ] Achievement has a premium animation.
- [ ] Certificate has a cinematic 3D reveal.
- [ ] Final CTA completes the visual story.
- [ ] Mobile has a dedicated reduced 3D experience.
- [ ] Reduced-motion users receive a static/simplified experience.
- [ ] Low-end devices receive a lightweight fallback.
- [ ] WebGL failure does not break the homepage.
- [ ] Three.js remains lazy-loaded.
- [ ] Initial page rendering remains fast.
- [ ] Important content remains HTML.
- [ ] Accessibility remains intact.
- [ ] No excessive animation.
- [ ] No dark-theme conversion.
- [ ] Admin pages remain primarily 2D.
- [ ] Checkout/payment remain usable and lightweight.

---

# 101. IMPLEMENTATION ORDER

Implement in this order.

## Phase 1 — Preserve and inspect

First inspect:

```text
tokens.css
globals.css
tailwind.config.cjs
Home.tsx
all components/home/*
components/three/*
components/motion/*
scenes/*
hooks/use-device-capabilities
hooks/use-reduced-motion
hooks/use-scroll-progress
```

Understand existing implementation before editing.

Do not overwrite working functionality blindly.

---

## Phase 2 — Design foundation

Implement/verify:

```text
color tokens
typography
spacing
glass
buttons
cards
aurora backgrounds
shadows
radius
```

---

## Phase 3 — Hero

Build:

```text
Learning Core
Hero typography
CTA
navbar
particles
mouse parallax
initial animation
```

Do not continue until the hero looks premium.

---

## Phase 4 — Scroll Controller

Build:

```text
HomeSceneController
CameraRig
ScrollProgress
scene progress mapping
```

This is the foundation of the cinematic experience.

---

## Phase 5 — Course Universe

Implement:

```text
course cards
3D depth
course data
orbit/position
selection
```

---

## Phase 6 — Featured Course

Implement:

```text
course card
3D laptop
card → laptop transition
course preview
```

---

## Phase 7 — Categories + Learning Journey

Implement:

```text
category worlds
learning path
scroll progression
```

---

## Phase 8 — Trainers + Achievement

Implement:

```text
trainer cards
achievement badge
progress visuals
```

---

## Phase 9 — Certificate

Implement:

```text
Certificate3D
certificate reveal
download CTA
verification CTA
```

---

## Phase 10 — Final CTA

Implement:

```text
return to core
CTA
footer transition
```

---

## Phase 11 — Responsive

Test:

```text
desktop
tablet
mobile
```

and create appropriate tiers.

---

## Phase 12 — Performance

Verify:

```text
bundle
FPS
memory
WebGL
lazy loading
image loading
3D asset loading
mobile performance
```

---

# 102. DO NOT DO THESE THINGS

Never:

```text
❌ Change the entire site to dark mode
❌ Replace #2563EB
❌ Replace the existing theme
❌ Modify backend APIs
❌ Rewrite authentication
❌ Rewrite payment flow
❌ Make admin pages 3D
❌ Put WebGL behind every card
❌ Add huge particle clouds
❌ Make everything rotate
❌ Use excessive bloom
❌ Use unreadable text
❌ Hide course prices
❌ Hide CTAs
❌ Create fake course data
❌ Break mobile usability
❌ Remove accessibility
❌ Put important text inside WebGL
❌ Load all 3D scenes in the initial bundle
❌ Create separate unrelated 3D worlds for every section
```

---

# 103. FINAL DESIGN TARGET

The finished homepage should communicate:

```text
ANTONY

Premium learning.
Practical skills.
Expert instructors.
Real progress.
Recognized achievement.
```

The visual story should communicate:

```text
DISCOVER
    ↓
LEARN
    ↓
PRACTICE
    ↓
BUILD
    ↓
ACHIEVE
    ↓
CERTIFY
```

The user should feel like they are moving through this journey as they scroll.

---

# 104. FINAL DESIGN FORMULA

Use this formula throughout the implementation:

```text
Existing Antony Brand
        +
Existing Light Theme
        +
GUVI/Udemy Course Structure
        +
Premium Product Design
        +
Learning Universe
        +
Scroll-Driven Camera
        +
Selective 3D
        +
Subtle Glass
        +
Blue/Violet/Cyan Lighting
        +
Excellent Typography
        +
Performance Progressive Enhancement
        =
Antony 3D Course Platform
```

---

# 105. FINAL INSTRUCTION TO THE IMPLEMENTATION AGENT

Treat this document as the source of truth for the homepage redesign.

Before changing code:

1. Inspect the existing implementation.
2. Preserve working functionality.
3. Reuse existing components.
4. Reuse existing design tokens.
5. Reuse existing API hooks.
6. Reuse existing motion utilities where possible.
7. Identify duplicated functionality before creating new components.
8. Implement the experience incrementally.
9. Test after each major scene.
10. Never sacrifice usability for visual effects.

The final result must be:

**Light. Premium. Cinematic. Educational. Fast. Responsive. Accessible. Conversion-focused.**

The 3D experience should feel like a natural extension of the Antony brand rather than an external animation added on top.

**Primary signature experience:**

> **Scroll through the Learning Universe — discover courses, enter a course, learn, progress, achieve, receive a certificate, and return to the Learning Core.**

That is the definitive visual direction for the Antony Course Selling homepage.