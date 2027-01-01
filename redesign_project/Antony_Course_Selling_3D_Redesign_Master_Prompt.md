# Antony Course Selling --- Premium 3D Frontend Redesign Master Prompt

## Objective

Transform the existing `Antony-course-selling` React/Vite frontend into
a **premium, attractive, light-theme 3D learning platform**.

This is a **frontend visual redesign only**. The existing application is
already functionally complete.

### Non-negotiable

Do NOT rewrite or change:

-   NestJS backend
-   PostgreSQL / Prisma
-   database schema or migrations
-   authentication / authorization / OTP
-   Razorpay / payment / webhook logic
-   enrollment logic
-   course APIs
-   customer / trainer / batch / category APIs
-   certificate generation / verification logic
-   notifications / email / WhatsApp
-   existing API contracts
-   React Query hooks
-   Zustand business state
-   routes
-   CRUD functionality
-   existing business logic

Only improve:

-   frontend visual design
-   layout
-   CSS / Tailwind
-   animation
-   3D scenes
-   3D assets
-   video assets
-   visual hierarchy
-   depth
-   glass surfaces
-   gradients
-   responsive presentation
-   loading / fallback states
-   hover and scroll interactions

Before creating new components, inspect and reuse existing components
wherever practical.

------------------------------------------------------------------------

# 1. Existing Architecture

``` text
React Web App
      ↓ Axios / React Query
NestJS API
      ↓ Prisma
PostgreSQL
      ↓
Redis + Notifications + Email/WhatsApp + Razorpay
```

Primary frontend:

``` text
apps/web/
```

Add/extend:

``` text
apps/web/src/
├── components/
│   ├── three/
│   └── motion/
├── scenes/
├── hooks/
└── assets/
    ├── 3d/
    ├── images/
    └── videos/
```

Recommended additions where compatible with the current project:

-   Three.js
-   `@react-three/fiber`
-   `@react-three/drei`
-   Framer Motion

------------------------------------------------------------------------

# 2. Visual Direction

Concept:

## Future Learning Universe

The site should feel like:

-   premium education platform
-   modern SaaS
-   elegant 3D product visualization
-   technology + learning
-   sophisticated motion
-   generous whitespace
-   polished and responsive

Avoid:

-   dark cyberpunk
-   gaming aesthetic
-   excessive neon
-   excessive WebGL
-   crypto-style UI
-   animation everywhere

The 3D should communicate:

**learning + technology + progress + achievement + premium quality**

------------------------------------------------------------------------

# 3. LIGHT COLOR SYSTEM

Use a bright/light theme only.

## Background

``` text
#FFFFFF
#F8FAFC
#F5F7FB
#EEF2FF
```

## Primary

``` text
#2563EB  Blue
#7C3AED  Purple
```

## Accent

``` text
#06B6D4  Cyan
#EC4899  Pink
```

## Text

``` text
#111827  Primary
#1E293B  Heading
#475569  Secondary
#64748B  Muted
```

## Soft surfaces

``` text
#FFFFFF
#F8FAFC
#EEF2FF
#F5F3FF
#ECFEFF
#FDF2F8
```

## Status

``` text
#22C55E  Success
#F59E0B  Warning
#EF4444  Error
#38BDF8  Info
```

## Main gradient

``` css
linear-gradient(135deg, #2563EB 0%, #7C3AED 55%, #06B6D4 100%);
```

## Secondary gradient

``` css
linear-gradient(135deg, #7C3AED 0%, #EC4899 100%);
```

## Hero background

``` css
background:
  radial-gradient(circle at 70% 25%, rgba(37,99,235,.12), transparent 35%),
  radial-gradient(circle at 85% 70%, rgba(124,58,237,.10), transparent 35%),
  radial-gradient(circle at 40% 80%, rgba(6,182,212,.08), transparent 35%),
  #FFFFFF;
```

------------------------------------------------------------------------

# 4. Glass / Depth System

Use a mixture of white cards, tinted cards, and subtle glass.

``` css
background: rgba(255,255,255,.78);
border: 1px solid rgba(15,23,42,.08);
box-shadow: 0 20px 60px rgba(15,23,42,.08);
backdrop-filter: blur(18px);
```

Depth:

``` text
Level 0 = background
Level 1 = normal cards
Level 2 = elevated cards
Level 3 = floating objects
Level 4 = hero / premium 3D
```

Shadows:

``` css
/* small */
0 8px 24px rgba(15,23,42,.06)

/* medium */
0 18px 45px rgba(15,23,42,.08)

/* large */
0 30px 80px rgba(15,23,42,.12)

/* glow */
0 0 40px rgba(37,99,235,.18)
```

------------------------------------------------------------------------

# 5. Flow + Three.js Strategy

Do NOT use Flow videos for every UI element.

## Google Flow

Use for:

-   hero cinematic
-   course showcase
-   certificate reveal
-   ambient 3D visual assets

## Three.js / React Three Fiber

Use for:

-   interactive hero objects
-   course card depth
-   certificate interaction
-   dashboard progress
-   achievement badges
-   3D educational objects

## Framer Motion

Use for:

-   page transitions
-   scroll reveals
-   card animation
-   buttons
-   success states
-   dashboard UI animation

## CSS / Tailwind

Use for:

-   layout
-   glass
-   shadows
-   gradients
-   responsive design
-   simple perspective effects

------------------------------------------------------------------------

# 6. 500 FLOW CREDIT BUDGET

Use the credits strategically:

``` text
Hero experiments                  150
Course / course-detail motion     80
Certificate                       80
Dashboard / achievements          60
Login / success                   40
Corrections                       50
Reserve                            40
------------------------------------
Total                             500
```

Do not generate separate videos for every course.

Build reusable components.

------------------------------------------------------------------------

# 7. HERO DESIGN

The Home hero is the primary 3D showcase.

Left:

``` text
Badge
Headline
Description
Primary CTA
Secondary CTA
Trust / stats
```

Right:

``` text
3D laptop
floating course panels
coding object
AI object
cloud object
certificate
soft glowing pedestal
```

Keep the left side clean for HTML text.

------------------------------------------------------------------------

# 8. HERO START FRAME

Generate `HERO_START.png` in Flow.

Prompt:

``` text
Premium light-theme 3D education platform hero scene. A futuristic silver laptop floating slightly above a smooth circular pedestal, laptop screen displaying a clean abstract learning interface, surrounded by small floating 3D education objects representing coding, AI, cloud, certificates and learning. White and very light blue background, soft blue purple cyan lighting, subtle pink accent, realistic glass and plastic materials, soft shadows, elegant SaaS product visualization, minimal premium composition, large clean negative space on the left for website headline, object composition concentrated on the right, no text, no logos, no people, 16:9 website hero composition.
```

------------------------------------------------------------------------

# 9. HERO END FRAME

Generate `HERO_END.png`.

Prompt:

``` text
Same exact premium 3D education platform scene and visual identity as the reference frame. The silver laptop and floating learning objects have moved slightly forward and toward the center, larger and more prominent, with a subtle clockwise rotation. The circular pedestal has a stronger blue-purple-cyan glow. Maintain the same white/light background, materials, lighting, shadows and object identities. Leave clean negative space on the left. No text, no logo, no people. 16:9.
```

------------------------------------------------------------------------

# 10. HERO VIDEO

Use the start and end frames to generate a short cinematic transition.

Prompt:

``` text
Smooth premium 3D product animation for a modern online learning platform. Start from the provided first frame and naturally transition into the provided final frame. The laptop gently floats upward while rotating only a few degrees. Floating education objects orbit very slowly. The camera performs a subtle cinematic push-in. Maintain exact object geometry, materials, colors, lighting and composition. White/light background, blue-purple-cyan lighting, soft shadows, no text changes, no new objects, no camera shake, no dramatic movement, premium SaaS advertisement style.
```

Animation target:

``` text
0 sec  stationary
1 sec  gentle floating begins
2 sec  objects move slightly
3 sec  camera push-in
4 sec  laptop rotates slightly
5 sec  glow increases subtly
6–8 sec final state
```

------------------------------------------------------------------------

# 11. HERO IMPLEMENTATION

Do not make the video the entire hero.

Architecture:

``` text
HeroSection
├── HeroContent
│   ├── Badge
│   ├── Heading
│   ├── Description
│   └── CTA
└── HeroVisual
    └── Video / Three.js
```

Text/buttons must remain real HTML.

Desktop visual width: approximately 45--55%.

Hero entrance:

``` text
Start:
opacity 0
scale .85
translateY 30px
rotateY -10deg

End:
opacity 1
scale 1
translateY 0
rotateY 0deg
```

------------------------------------------------------------------------

# 12. COURSE CARDS

Do not create a Flow video for each course.

Create one reusable `Course3DCard`.

Normal:

``` text
rotateX 0
rotateY 0
scale 1
translateY 0
```

Hover:

``` text
rotateX 4deg
rotateY -4deg
scale 1.03
translateY -8px
```

Layers:

``` text
image  translateZ(25px)
title  translateZ(15px)
CTA    translateZ(30px)
```

Use subtle blue/cyan hover glow.

------------------------------------------------------------------------

# 13. COURSES PAGE

Preserve:

-   search
-   filtering
-   categories
-   course data
-   pagination
-   API hooks
-   navigation

Add:

-   light premium background
-   ambient gradients
-   3D card tilt
-   elevated images
-   soft shadows
-   hover glow
-   staggered entrance
-   smooth filter transitions
-   responsive layout

Entrance:

``` text
Start:
opacity 0
translateY 40px
rotateX 8deg

End:
opacity 1
translateY 0
rotateX 0deg
```

Stagger approximately 50--80ms.

------------------------------------------------------------------------

# 14. CATEGORIES

Create floating 3D category portals.

Categories may include:

-   Web Development
-   App Development
-   Data Science
-   AI & ML
-   Cyber Security
-   UI/UX
-   Business

Use:

-   icon
-   subtle extrusion
-   soft gradient
-   hover depth
-   tiny particles

Keep them easy to click.

------------------------------------------------------------------------

# 15. LEARNING JOURNEY

Create a visual path:

``` text
Choose Course
      ↓
Learn
      ↓
Practice
      ↓
Project
      ↓
Certificate
```

Use floating nodes and connecting lines.

Use scroll movement subtly.

------------------------------------------------------------------------

# 16. TRAINERS

Keep trainer cards mostly 2D.

Add:

-   image elevation
-   subtle perspective
-   soft shadow
-   hover depth
-   small glow

------------------------------------------------------------------------

# 17. TESTIMONIALS

Use elegant glass cards.

Hover:

``` text
translateY(-5px)
rotateX(2deg)
```

Keep text readable.

------------------------------------------------------------------------

# 18. FINAL CTA

Use a premium light CTA.

Sequence:

``` text
soft glowing orb
↓
floating learning objects
↓
CTA
```

Do not make it visually noisy.

------------------------------------------------------------------------

# 19. COURSE DETAIL PAGE

Preserve:

-   course data
-   pricing
-   reviews
-   curriculum
-   enrollment
-   checkout
-   wishlist
-   API hooks

Desktop:

``` text
LEFT:
course title
description
rating
price
CTA

RIGHT:
3D laptop/course object
```

Mobile:

``` text
content
↓
3D visual
↓
details
```

Use subtle mouse rotation and scroll depth.

Functional content remains HTML.

------------------------------------------------------------------------

# 20. COURSE DETAIL FLOW ASSET

Generate:

``` text
COURSE_DETAIL_START.png
COURSE_DETAIL_END.png
course-showcase.webm
course-showcase.mp4
```

Keep the same:

-   laptop
-   materials
-   lighting
-   background
-   visual identity

Only change position/scale/rotation between start and end.

------------------------------------------------------------------------

# 21. CHECKOUT

Checkout must remain conversion-first.

Use:

-   white card
-   soft shadow
-   subtle gradient
-   small decorative 3D orb

Do not add a heavy WebGL scene.

Do not modify Razorpay/payment behavior.

------------------------------------------------------------------------

# 22. PAYMENT SUCCESS

Use Framer Motion/CSS.

``` text
dot
↓
circle
↓
checkmark
↓
particles
↓
success card
```

Start:

``` text
scale .2
opacity 0
```

Middle:

``` text
scale 1.15
```

End:

``` text
scale 1
opacity 1
```

Success color:

``` text
#22C55E
```

------------------------------------------------------------------------

# 23. PAYMENT FAILED

``` text
dot
↓
circle
↓
X
↓
error card
```

Error:

``` text
#EF4444
```

Do not modify payment logic.

------------------------------------------------------------------------

# 24. LOGIN

Keep login clean.

Main login content remains normal HTML.

Use a small 3D education object:

-   graduation cap
-   books
-   laptop
-   learning orb

Do not create a huge scene.

------------------------------------------------------------------------

# 25. LEARNER DASHBOARD

Preserve:

-   API
-   React Query
-   Zustand
-   customer state
-   progress data
-   navigation
-   business logic

Add:

-   3D progress ring
-   elevated course cards
-   achievement badges
-   depth-based statistics
-   learning timeline
-   subtle chart animation

Avoid full-screen heavy WebGL.

------------------------------------------------------------------------

# 26. PROGRESS RING

Use:

``` text
75%
```

with:

-   blue
-   purple
-   cyan

Animate only on load or progress change.

Do not constantly rotate.

------------------------------------------------------------------------

# 27. ACHIEVEMENT BADGES

Use subtle 3D medals/trophies.

Hover:

``` text
rotateY 360deg
scale 1.08
```

Use existing brand/status colors.

------------------------------------------------------------------------

# 28. LEARNING TIMELINE

``` text
Course
  │
  ├── Module 1 ✓
  │
  ├── Module 2 ✓
  │
  ├── Module 3 ●
  │
  └── Module 4 ○
```

Completed = cyan/green glow.

Current = purple glow.

Locked = muted gray/blue.

------------------------------------------------------------------------

# 29. CERTIFICATE

Certificate is one of the highest-value 3D experiences.

Use:

-   white/off-white certificate
-   navy text
-   gold border
-   blue/purple/cyan lighting
-   subtle gold particles
-   premium pedestal

Start:

``` text
rotateY -90deg
scale .85
opacity 0
```

End:

``` text
rotateY 0deg
scale 1
opacity 1
```

Use:

``` text
#F59E0B
```

for premium gold.

------------------------------------------------------------------------

# 30. CERTIFICATE FLOW PROMPT

``` text
Premium cinematic 3D certificate reveal for a modern online learning platform. A high-quality elegant certificate begins almost edge-on and slowly rotates toward the camera until the full certificate is visible. White premium paper, refined navy typography, subtle gold border and seal, soft blue-purple-cyan studio lighting, clean bright background, realistic paper and metallic materials, subtle gold particles appearing near the end, premium education brand aesthetic, smooth controlled camera movement, no people, no extra text, no logo changes, no distortion, no camera shake.
```

Keep:

``` text
Download Certificate
Verify Certificate
```

as normal accessible HTML buttons.

------------------------------------------------------------------------

# 31. RECORDED VIDEOS

Keep the actual video player normal.

Add:

-   elevated container
-   soft glass frame
-   animated progress bar
-   subtle chapter markers

No WebGL video player.

------------------------------------------------------------------------

# 32. LIVE SESSIONS

Keep functionality normal.

Use:

``` text
● LIVE
```

with subtle pulse.

Cards can lift slightly on hover.

------------------------------------------------------------------------

# 33. ADMIN

Admin is productivity-first.

Keep:

-   tables
-   filters
-   forms
-   dialogs
-   CRUD
-   charts
-   analytics

Add only:

-   white cards
-   soft depth
-   subtle glass
-   KPI entrance
-   chart animation
-   button micro-interactions
-   row hover

Do NOT add heavy WebGL to admin.

------------------------------------------------------------------------

# 34. MOBILE

Implement progressive enhancement:

``` text
High capability → full 3D
Medium → lightweight 3D
Low → CSS motion/static
Reduced motion → static/simple
```

Do not assume desktop GPU performance on mobile.

------------------------------------------------------------------------

# 35. REDUCED MOTION

Create/use:

``` text
use-reduced-motion.ts
```

Disable:

-   continuous rotation
-   parallax
-   particles
-   camera movement
-   auto-orbit

Keep:

-   fade
-   simple slide
-   normal interaction

------------------------------------------------------------------------

# 36. LOADING

Never block the page waiting for 3D.

Use:

``` text
static fallback
↓
3D loads
↓
3D replaces fallback
```

Do not show a blank canvas.

------------------------------------------------------------------------

# 37. PERFORMANCE

Target approximately:

``` text
Desktop: 60 FPS
Mobile: 30–60 FPS
```

Prefer 10--30 meaningful objects over 100+ objects.

Use:

-   lazy loading
-   code splitting
-   memoization
-   compressed models
-   optimized textures
-   limited particles
-   resource disposal
-   limited animation loops

------------------------------------------------------------------------

# 38. MODEL OPTIMIZATION

Prefer:

``` text
GLB
Draco
KTX2 where appropriate
optimized textures
low-poly geometry
```

Avoid large models.

------------------------------------------------------------------------

# 39. VIDEO OPTIMIZATION

Prefer:

``` text
WebM
MP4 fallback
```

Example:

``` text
apps/web/src/assets/videos/
├── hero-learning.webm
├── hero-learning.mp4
├── course-showcase.webm
├── course-showcase.mp4
├── certificate-reveal.webm
└── certificate-reveal.mp4
```

Prefer optimized 1080p web assets instead of huge 4K files.

------------------------------------------------------------------------

# 40. GLOBAL PAGE TRANSITION

Use Framer Motion.

Exit:

``` text
opacity 1 → .6
scale 1 → .98
```

Enter:

``` text
opacity 0 → 1
translateY 20px → 0
```

Duration:

``` text
400–600ms
```

------------------------------------------------------------------------

# 41. GLOBAL INTERACTION LEVELS

Level 1 --- Micro:

``` text
button hover → translateY(-2px)
button active → translateY(1px)
```

Level 2 --- Object:

``` text
card hover → tilt
```

Level 3 --- Scene:

``` text
hero mouse → subtle camera/object movement
```

Do not animate everything.

------------------------------------------------------------------------

# 42. PAGES THAT SHOULD NOT BE HEAVY 3D

Keep mostly 2D:

-   admin tables
-   admin forms
-   course creation
-   batch management
-   trainer CRUD
-   customer CRUD
-   category CRUD
-   payment forms
-   OTP forms
-   search
-   filters
-   data tables
-   large forms
-   video player

Use only:

-   depth
-   shadow
-   glass
-   gradients
-   micro-motion

------------------------------------------------------------------------

# 43. PRIORITY

## Tier 1

-   Home Hero
-   Course Cards
-   Course Detail Hero
-   Certificate
-   Learner Dashboard

## Tier 2

-   Categories
-   Learning Journey
-   Achievements
-   Login
-   Payment Success

## Tier 3

-   Testimonials
-   Trainer Cards
-   Live Sessions
-   Recorded Courses

## Tier 4

-   Admin
-   CRUD
-   Forms
-   Tables

------------------------------------------------------------------------

# 44. IMPLEMENTATION ORDER

``` text
1. Backup + Git branch
2. Codex frontend analysis
3. Design tokens
4. 3D infrastructure
5. Flow Hero start/end
6. Flow Hero video
7. Home
8. Courses
9. Flow course showcase
10. Course Detail
11. Learner Dashboard
12. Flow Certificate
13. Certificate
14. Login + Checkout + Payment states
15. Admin visual polish
16. Mobile optimization
17. Performance audit
18. Final visual QA
19. Build/typecheck
20. Commit/push
```

------------------------------------------------------------------------

# 45. GIT SAFETY

Before changes:

``` bash
git status
git checkout -b redesign/3d-learning-experience
```

Run the existing baseline build/typecheck commands from the repository.

Commit frequently:

``` text
feat(web): add 3d design foundation
feat(web): redesign home hero
feat(web): add 3d course cards
feat(web): redesign course detail
feat(web): enhance learner dashboard
feat(web): add certificate 3d reveal
feat(web): enhance login and payment states
feat(web): polish admin visual system
perf(web): optimize 3d assets
```

------------------------------------------------------------------------

# 46. CODEX MASTER OPERATING RULE

At the beginning of every implementation phase, follow this rule:

> This is an existing production-ready application. Modify the frontend
> presentation only. Do not rewrite working components unnecessarily.
> Reuse existing components, hooks, routes, API calls and data. Before
> creating a new component, inspect whether an existing component can be
> extended. Do not change backend, database, authentication,
> authorization, payment, enrollment or business logic.

------------------------------------------------------------------------

# 47. CODEX PHASE 1 --- ANALYSIS ONLY

``` text
Analyze the existing Antony-course-selling monorepo specifically apps/web.

DO NOT MODIFY ANY FILES YET.

Inspect:
- React/Vite architecture
- routes
- pages
- existing components
- shared UI
- Tailwind configuration
- global CSS
- hooks
- React Query
- Zustand
- API clients
- responsive breakpoints
- existing animations
- image/video assets
- reusable layout components

The application is already functionally complete.

The upcoming task is a frontend-only premium LIGHT-THEME 3D redesign.

Backend, Prisma, database, authentication, authorization, payments, Razorpay, enrollment logic, APIs, CRUD functionality, hooks, stores and business logic must remain unchanged.

Identify the safest integration points for:
- Three.js
- React Three Fiber
- Drei
- Framer Motion
- 3D assets
- Flow-generated video assets
- reduced-motion support
- mobile fallback
- static fallback
- device capability detection

Produce a detailed implementation plan grouped by:
- Home
- Courses
- Course Detail
- Login
- Checkout
- Payment Success/Failed
- Learner Dashboard
- Certificate
- Recorded Videos
- Live Sessions
- Admin

Do not implement anything.
```

------------------------------------------------------------------------

# 48. CODEX PHASE 2 --- DESIGN FOUNDATION

``` text
Implement only the frontend visual foundation for the new premium LIGHT-THEME 3D redesign.

Do not modify:
- backend
- API contracts
- Prisma
- database
- authentication
- authorization
- payment logic
- enrollment logic
- business logic

Preserve the existing brand direction but move the visual system to a premium light theme.

Use:
#FFFFFF
#F8FAFC
#F5F7FB
#EEF2FF
#2563EB
#7C3AED
#06B6D4
#EC4899
#111827
#475569
#64748B

Create reusable design tokens for:
- colors
- gradients
- glass surfaces
- shadows
- depth
- border radius
- typography
- spacing
- animation duration
- easing

Create reusable utilities/components for:
- reduced motion
- device capability
- static fallback
- page transition
- reveal animation
- parallax
- card tilt
- magnetic button

Do not redesign individual pages yet.

Run typecheck/build.
```

------------------------------------------------------------------------

# 49. CODEX PHASE 3 --- THREE.JS FOUNDATION

``` text
Implement the reusable 3D frontend infrastructure.

Use React Three Fiber and Drei only where appropriate.

Create or extend:
- ThreeCanvas
- FloatingObject
- GlowOrb
- ParticleField
- FloatingCard
- Course3DCard
- Certificate3D
- LaptopModel

Create scenes:
- HeroScene
- CourseScene
- CertificateScene
- LearningScene
- LoginScene

Requirements:
- lazy-load 3D scenes
- do not block initial page rendering
- reduced motion support
- mobile fallback
- static fallback
- dispose Three.js resources
- avoid unnecessary animation loops
- controlled particle count
- reusable props
- no business logic changes

Run typecheck/build.
```

------------------------------------------------------------------------

# 50. CODEX PHASE 4 --- HOME

``` text
Redesign ONLY the existing Home page.

Do not change:
- routes
- API calls
- business logic
- data fetching
- React Query hooks
- Zustand
- navigation behavior

Implement:
1. 3D Hero
2. Featured Courses
3. Categories
4. Learning Journey
5. Trainers
6. Testimonials
7. Final CTA
8. Footer

Hero:
- HTML text on left
- Flow-generated 3D visual on right
- subtle mouse parallax
- scroll depth
- premium white background
- blue/purple/cyan glow
- no dark theme

Hero entrance:
opacity 0 → 1
scale .85 → 1
translateY 30px → 0

Course card entrance:
opacity 0 → 1
translateY 40px → 0
rotateX 8deg → 0deg

Course hover:
rotateX ±4deg
rotateY ±4deg
translateY -8px
scale 1.03

Do not over-animate.

Preserve existing content and functionality.

Test desktop/tablet/mobile.

Run typecheck/build.
```

------------------------------------------------------------------------

# 51. CODEX PHASE 5 --- COURSES

``` text
Redesign ONLY the existing Courses page.

Preserve:
- search
- filtering
- categories
- course data
- pagination
- API hooks
- navigation

Use the established light 3D design system.

Implement:
- premium light background
- ambient gradients
- 3D course-card tilt
- elevated course image
- depth layers
- hover glow
- staggered entrance
- smooth category/filter transitions
- responsive layout

Do not generate separate videos for each course.

Use one reusable Course3DCard component driven by existing course data.

Preserve all functionality.

Run typecheck/build.
```

------------------------------------------------------------------------

# 52. CODEX PHASE 6 --- COURSE DETAIL

``` text
Redesign ONLY the existing Course Detail page.

Preserve:
- course data
- pricing
- reviews
- curriculum
- enrollment
- checkout
- wishlist
- API hooks
- business logic

Desktop:
left = course content
right = premium 3D course visual

Mobile:
content first
3D visual second

Use the generated course/laptop visual.

Add subtle:
- mouse rotation
- parallax
- scroll depth
- entrance animation

All course information and CTAs remain real HTML.

Never put functional text inside canvas.

Run typecheck/build.
```

------------------------------------------------------------------------

# 53. CODEX PHASE 7 --- LEARNER DASHBOARD

``` text
Redesign ONLY the learner dashboard.

Preserve:
- API
- React Query
- Zustand
- customer state
- progress data
- navigation
- business logic

Implement:
- 3D progress ring
- elevated course cards
- achievement badges
- statistics depth
- learning timeline
- subtle animated charts
- premium light glass cards

Do not use a heavy full-screen WebGL scene.

Prioritize readability and performance.

Run typecheck/build.
```

------------------------------------------------------------------------

# 54. CODEX PHASE 8 --- CERTIFICATE

``` text
Redesign ONLY the Certificate page.

Preserve:
- certificate generation
- certificate data
- download
- verification
- API behavior

Implement premium 3D certificate reveal.

Start:
rotateY -90deg
scale .85
opacity 0

End:
rotateY 0deg
scale 1
opacity 1

Visual:
- premium white certificate
- navy typography
- gold border
- subtle blue/purple/cyan lighting
- gold particles
- bright background

Download and Verify must remain accessible HTML buttons.

Provide static fallback when WebGL is unavailable.

Run typecheck/build.
```

------------------------------------------------------------------------

# 55. CODEX PHASE 9 --- LOGIN + PAYMENT

``` text
Upgrade ONLY:
- Login
- Checkout
- Payment Success
- Payment Failed

Do not change:
- authentication
- OTP
- payment
- Razorpay
- API calls
- validation
- navigation
- business logic

Login:
- lightweight 3D education object
- premium light layout

Checkout:
- mostly 2D
- subtle depth
- no heavy WebGL

Success:
dot → circle → checkmark → particles → success card

Failed:
dot → circle → X → error card

Keep all forms functional and accessible.

Run typecheck/build.
```

------------------------------------------------------------------------

# 56. CODEX PHASE 10 --- ADMIN

``` text
Apply the new light visual system to Admin pages.

Do not modify:
- CRUD
- API hooks
- tables
- forms
- dialogs
- business logic
- data fetching

Use:
- white cards
- soft shadows
- subtle glass
- gentle depth
- KPI entrance animation
- chart animation
- button micro-interactions
- row hover states

Do NOT introduce heavy WebGL scenes to admin.

The admin must remain fast and productivity-focused.

Run typecheck/build.
```

------------------------------------------------------------------------

# 57. CODEX FINAL PERFORMANCE AUDIT

``` text
Perform a dedicated frontend performance audit of the new 3D implementation.

Check:
- bundle size
- Three.js loading
- lazy loading
- code splitting
- GLB sizes
- texture sizes
- video sizes
- unnecessary rerenders
- animation loops
- WebGL resource disposal
- memory leaks
- mobile performance
- reduced motion
- static fallbacks
- loading states
- layout shift
- initial render

Optimize without changing:
- visual design
- functionality
- routes
- APIs
- business logic

Make 3D progressively enhanced rather than required for basic usability.

Run:
- typecheck
- production build
- existing lint/test commands
```

------------------------------------------------------------------------

# 58. FINAL QA

## Functional

-   [ ] Home works
-   [ ] Courses work
-   [ ] Search works
-   [ ] Filters work
-   [ ] Course Detail works
-   [ ] Login works
-   [ ] OTP works
-   [ ] Checkout works
-   [ ] Razorpay works
-   [ ] Payment success works
-   [ ] Payment failure works
-   [ ] Enrollment works
-   [ ] Dashboard works
-   [ ] Progress works
-   [ ] Certificate works
-   [ ] Certificate download works
-   [ ] Certificate verification works
-   [ ] Recorded videos work
-   [ ] Live sessions work
-   [ ] Admin CRUD works
-   [ ] Notifications work

## Visual

-   [ ] Light theme consistent
-   [ ] No accidental dark sections
-   [ ] Blue/purple/cyan palette consistent
-   [ ] 3D style consistent
-   [ ] Shadows consistent
-   [ ] Border radius consistent
-   [ ] Typography consistent
-   [ ] Hero is premium
-   [ ] Course cards have subtle depth
-   [ ] Dashboard is premium
-   [ ] Certificate is premium
-   [ ] Admin remains clean

## Performance

-   [ ] 3D lazy loads
-   [ ] Videos lazy load
-   [ ] Static fallback exists
-   [ ] Reduced motion works
-   [ ] Mobile fallback works
-   [ ] WebGL resources are disposed
-   [ ] No unnecessary animation loops
-   [ ] Assets are optimized
-   [ ] Production build succeeds

------------------------------------------------------------------------

# 59. FINAL PRINCIPLE

The application is already complete.

**KEEP THE ENGINE. CHANGE THE EXPERIENCE.**

Use:

``` text
Google Flow
→ cinematic 3D assets

Three.js / React Three Fiber
→ interactive 3D

Framer Motion
→ UI motion

CSS / Tailwind
→ visual system

Existing React architecture
→ functionality
```

The final result should be:

**Clean + premium + modern + educational + technological + interactive**

not:

**dark + noisy + gaming + excessive neon + WebGL demo.**
