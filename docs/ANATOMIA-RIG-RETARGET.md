# ANATOMIA · RETARGET — alpha.56 (candidate autonome)

Base `f08e3c8d32c2ceba2389a7b1abe4c8312e5af6be`. Capability `anatomy.rig-retarget.prepareRigidRigRetarget`. This is a geometric channel transfer for homologous skeletons, not an inverse-kinematics, cloth or physical collision solver.

## Contract

`prepareRigidRigRetarget(source,target,{translationJoints=[],positionToleranceM=1e-5,scaleTolerance=1e-5})` accepts joint arrays with {id,parentId,position,rotation,scale}; a single rooted tree, identical IDs and parent relation, common external coordinate frame, near-unit scale (1 ± 1e-4), normalized XYZW quaternions (numeric input tolerance 1e-4). The caller must establish the external frame. All other topologies and non-rigid matrices are out of scope.

The returned frozen handle exposes `mapTrack(id,property,values)`, property quaternion, position or scale; values are flat arrays or numeric typed arrays. It returns {constant,values} (Float64Array). Track times, interpolation and retarget activation belong to the caller. Fixed translations and scale channels are checked against the source rest with the specified tolerance; unsupported animation is refused, not silently discarded. Constant channels collapse to a single target rest value. Explicit movable joints retain source translation delta expressed via the parent alignment. There is no automatic scaling of root motion or inference of semantics. The descriptor and input channels are not modified.

Let S_i and T_i be bind-world rotations (relative to the common exterior frame) and A_i = S_i^-1 T_i. Local rotation transfer is Q'_i = A_parent^-1 Q_i A_i. In the rigid model, the target joint's world-relative rotation from bind equals the source's, irrespective of differing bind axes. Applying source bind channels yields exactly the target bind channels (up to floating round-off). For an explicit translation, p'_i = p^0_target + A_parent^-1(p_i-p^0_source). Fixed child offsets and rest scales are the target's. Unit scale is assumed in the derivation; near-unit scale accepts the numeric noise of imported skeletons, no shear or nonuniform affine transfer is claimed.

## Qualification

Five Node tests on synthetic rigid trees: rest identity, world-relative rotation, animated translation coordinate transport, rejected inputs and constant-channel compaction/no mutation. Existing isolated vendor ABI test also passes (6 tests total, no complete upstream suite run). No renderer, worker or new dependency. No claim of physical admissibility or arbitrary topology retargeting. The API is exported through the index and selective plugin. Integration into Origins requires asset-specific qualification, including surface checks and end-effector contacts.

## FUNDAMENTA · ANATOMIA-RIG-01

ANGLE: local and world frames; SYMÉTRIE: same topology and invariant relative orientation; PERTE: explicit rejection of unsupported offsets instead of loss of anatomical proportions; TEMPS: transfer of each channel sample, interpolation authority stays outside. ÉNERGIE: no physical calculation.

Observation motivating this capability: foreign absolute animation channels can replace a target's bind offsets. Hypothesis: transferring the relative rotation and keeping target offsets preserves morphometric geometry. Initial constraints: two rigid homologous trees, common exterior frame, numeric tolerance. Action: derive the above conjugation and test it independently. Prediction: source bind maps to target bind and relative global rotations agree. Observed: five targeted tests and isolated vendor test passed. Limit: preserving geometry does not itself prevent source/garment crossing or maintain hand/foot contacts. Decision: publish as a standalone candidate; use OFFICINA for asset qualification before activating the transfer in gameplay.
