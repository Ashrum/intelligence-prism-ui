# Component sources and attribution

## FilterBar

The FilterBar single-piece adapts COSS Particles from [cosscom/ui](https://github.com/cosscom/ui) at commit `11f4620946e5fb0e2c12a815388ccdf5b3120dd0`. The upstream [MIT license](https://github.com/cosscom/ui/blob/11f4620946e5fb0e2c12a815388ccdf5b3120dd0/LICENSE) is reproduced in [LICENSE](LICENSE).

| Upstream source path | Dependency surface in the upstream file |
| --- | --- |
| `apps/examples/calcom/components/app/filter-chip-shell.tsx` | COSS Button, Group and class merger, Lucide, React |
| `apps/examples/calcom/components/app/filter-chip-options.tsx` | COSS Avatar, Badge, Button, Combobox and class merger, Lucide, React, local filter shell and types |
| `apps/examples/calcom/components/app/filter-bar-actions.tsx` | COSS Button and class merger, React |

These are application example modules, so the port records their imports in place of per-file registry manifests. The local adaptation uses the existing `@ole/ui` COSS Button, Group and Base UI Popover with Lucide and the local class merger. Popover inherits the `PortalScope` container and delegates positioning and focus to Base UI. The controlled single-choice model accepts optional counts, preserves the selected zero-count option, and supports a removable text-only chip. Labels and accessible names come from the caller. Tailwind v4 semantic tokens and the existing `prefers-reduced-motion` theme rules cover the chip and its popup.

Net new npm dependencies for C5: **0**. Dice UI's `base/ui/faceted.tsx` imports `cmdk`, which OLE_FRONTEND_COMPONENT_SYSTEM_SPEC_v1.5 §2.4 excludes.

## Wave 2 reference sources

The [Dice UI MIT registry](https://github.com/sadmann7/diceui/blob/618791b98e571772db9fd643c244b62df71bb726/LICENSE) at `618791b98e571772db9fd643c244b62df71bb726` is the historical interaction reference. OLE owns these three compositions and uses public COSS primitives for fields and actions.

| Reference | Local scope |
| --- | --- |
| [Base Editable](https://github.com/sadmann7/diceui/blob/618791b98e571772db9fd643c244b62df71bb726/docs/registry/bases/base/ui/editable.tsx) | COSS Field, Input and Button present the single-line draft, explicit commit and cancel. OLE handles IME and focus return. |
| [Base Tags Input](https://github.com/sadmann7/diceui/blob/618791b98e571772db9fd643c244b62df71bb726/docs/registry/bases/base/ui/tags-input.tsx) | The [COSS chip recipe](https://coss.com/ui/docs/components/combobox#multiple-selection) covers selecting known values. COSS InputGroup, Badge and Button present the local free-entry tags, which support delimiters, paste, de-duplication, limits and IME. |
| [Base File Upload](https://github.com/sadmann7/diceui/blob/618791b98e571772db9fd643c244b62df71bb726/docs/registry/bases/base/ui/file-upload.tsx) | The [COSS File Input recipe](https://coss.com/ui/docs/components/input#file) opens the system picker through a shared Input and a labelled Button. The queue adapts [shadcn/ui Base Attachment](https://github.com/shadcn-ui/ui/blob/0e5b2e621a9ee4cf6a604bbe6c5c0d5b70561eb4/apps/v4/registry/bases/base/ui/attachment.tsx) to a semantic list. Each row has media, a file title, size metadata and the existing remove Button. OLE handles cumulative selection, validation, localized labels and focus return. The consuming host owns upload processing and retry. |

Net new npm dependencies for the three particles: **0**.

The FileUpload candidate uses the interaction described by [ReUI Base File Upload](https://reui.io/docs/components/base/file-upload) for opt-in multi-file drop and a host-controlled file preview. The OLE implementation uses native file drag events, the existing picker validation, the semantic queue above and COSS Button. The Gallery host owns its preview Dialog and releases its local image URL on close or replacement. The candidate adds zero npm dependencies.

QueryFilters follows the field, operator and value editing flow in [ReUI Base Filters](https://github.com/keenthemes/reui/blob/067aa0dc7f8bbfec1cd76fc5ad31f842be5f569a/registry-reui/bases/base/reui/filters/filters.tsx). OLE composes FilterBar, Popover, Select, Input and DatePicker. The host owns the query and persistence. [Base file upload reference](https://github.com/keenthemes/reui/blob/067aa0dc7f8bbfec1cd76fc5ad31f842be5f569a/registry-reui/bases/base/hooks/use-file-upload.ts) documents the native interaction used by the FileUpload candidate. BulkActionBar follows OLE’s filter-list-bulk contract and uses the existing COSS Button. OLE authored these additions with no copied ReUI source.

## Chapter Tree and Sortable

Tree adopts the [OLE textbook directory](https://gitlab.wj985.cc/ole/ole-workbench/-/blob/fce37fae19b90f567e509f237fd381a3253e4227/src/components/prism-next/textbook-directory-outline.tsx) and the [COSS Origin Tree adaptation](https://gitlab.wj985.cc/ole/ole-workbench/-/blob/fce37fae19b90f567e509f237fd381a3253e4227/src/vendor/coss-origin-tree.md). Its Headless Tree features manage visible items, keyboard navigation and roving focus. The host controls selection, expanded IDs and asynchronous chapter loading. Source and license for the 1.8.1 core and React packages are available at [Headless Tree’s pinned revision](https://github.com/lukasbach/headless-tree/blob/800f3a95b816af41dfa906d06e40e477da8e0345/LICENSE).

Sortable adapts the [OLE paper sorting handle](https://gitlab.wj985.cc/ole/ole-workbench/-/blob/fce37fae19b90f567e509f237fd381a3253e4227/src/features/teacher/papers/compose-paper-sortable.tsx) and its revision-aware commit flow for controlled lists and grids. Section mapping and saving are owned by the paper editor. The workbench pins dnd kit [core 6.3.1](https://github.com/clauderic/dnd-kit/tree/e9215e820798459ae036896fce7fd9a6fe855772), [sortable 10.0.0](https://github.com/clauderic/dnd-kit/tree/2d862922975e5fa73e1a11845f8c781296f21d4b), [utilities 3.2.2](https://github.com/clauderic/dnd-kit/tree/694dcc2f62e5269541fc941fa6c9af46ccd682ad) and the transitive [accessibility 3.1.1](https://github.com/clauderic/dnd-kit/tree/2ed036393f80066423545acfe1b394ca0822c1fe).

The packaged [MIT notices](LICENSE) cover the COSS and Origin UI adaptation, Headless Tree and dnd kit. OLE used the public ReUI Base [Tree](https://github.com/keenthemes/reui/blob/067aa0dc7f8bbfec1cd76fc5ad31f842be5f569a/registry-reui/bases/base/reui/tree.tsx) and [Sortable](https://github.com/keenthemes/reui/blob/067aa0dc7f8bbfec1cd76fc5ad31f842be5f569a/registry-reui/bases/base/reui/sortable.tsx) as interaction references.

## Stepper and Timeline

OLE authored both controlled compositions using React, semantic HTML, and the existing OLE controls and tokens. The interaction references are the [MIT-licensed](https://github.com/keenthemes/reui/blob/067aa0dc7f8bbfec1cd76fc5ad31f842be5f569a/LICENSE.md) ReUI Base [Stepper](https://github.com/keenthemes/reui/blob/067aa0dc7f8bbfec1cd76fc5ad31f842be5f569a/registry-reui/bases/base/reui/stepper.tsx) and [Timeline](https://github.com/keenthemes/reui/blob/067aa0dc7f8bbfec1cd76fc5ad31f842be5f569a/registry-reui/bases/base/reui/timeline.tsx). Both use the existing package dependency graph.

Stepper follows the workbench’s [named stages and explicit navigation](https://gitlab.wj985.cc/ole/ole-workbench/-/blob/fce37fae19b90f567e509f237fd381a3253e4227/src/components/prism-next/stepper.tsx). The Gallery exam host supplies the draft, validation and local submission receipt. Timeline displays ordered events with timestamps and content provided by its host. The grading example models [teacher review events](https://gitlab.wj985.cc/ole/ole-workbench/-/blob/fce37fae19b90f567e509f237fd381a3253e4227/src/features/teacher/grading/workflow/domain-types.ts) and their historical [review decisions](https://gitlab.wj985.cc/ole/ole-workbench/-/blob/fce37fae19b90f567e509f237fd381a3253e4227/src/features/teacher/grading/workflow/ReviewDecision.tsx) using synthetic data.

Stepper’s `presentation="track"` uses OLE tokens and markup. The horizontal and vertical connectors, markers, and label spacing refer to [COSS Origin Stepper](https://coss.com/origin/stepper). Completion, current, future, and error affordances refer to [IBM Carbon Progress Indicator](https://www.carbondesignsystem.com/building-blocks/core/components/progress-indicator/guidelines). The Gallery grading preparation sample owns its synthetic roster and scan results. The default presentation remains available to FormWizard and existing consumers.
