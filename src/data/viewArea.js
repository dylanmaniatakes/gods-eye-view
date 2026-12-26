import * as Cesium from 'cesium';

/** Reusable view test with a quarter-viewport warm margin on every edge.
 * Keeps nearby visuals ready during pans without changing the camera frustum.
 * Accepts the renderer's camera port (`pose()`) or a Cesium camera (tests,
 * legacy viewers). Unknown camera types fail open.
 */
export function createViewArea({ padding = 0.25 } = {}) {
  const perspective = new Cesium.PerspectiveOffCenterFrustum();
  const orthographic = new Cesium.OrthographicOffCenterFrustum();
  const sphere = new Cesium.BoundingSphere();
  const volume = new Cesium.CullingVolume();
  let ready = false;
  let portFrame = null;
  return {
    update(camera) {
      ready = false;
      portFrame = null;
      const pose = typeof camera?.pose === 'function' ? camera.pose() : null;
      if (pose) {
        const keys = [
          'position',
          'direction',
          'right',
          'up',
          'fovy',
          'aspectRatio',
        ];
        if (
          keys.every((key) =>
            key === 'fovy' || key === 'aspectRatio'
              ? Number.isFinite(pose[key])
              : pose[key] &&
                ['x', 'y', 'z'].every((axis) =>
                  Number.isFinite(pose[key][axis]),
                ),
          ) &&
          pose.fovy > 0 &&
          pose.aspectRatio > 0
        ) {
          portFrame = pose;
          ready = true;
        }
        return;
      }
      const source = camera?.frustum?.offCenterFrustum ?? camera?.frustum;
      if (
        !camera?.positionWC ||
        !camera.directionWC ||
        !camera.upWC ||
        !['left', 'right', 'top', 'bottom', 'near', 'far'].every((key) =>
          Number.isFinite(source?.[key]),
        )
      )
        return;
      const frustum =
        source instanceof Cesium.OrthographicOffCenterFrustum
          ? orthographic
          : perspective;
      const dx = (source.right - source.left) * padding;
      const dy = (source.top - source.bottom) * padding;
      frustum.left = source.left - dx;
      frustum.right = source.right + dx;
      frustum.bottom = source.bottom - dy;
      frustum.top = source.top + dy;
      frustum.near = source.near;
      frustum.far = source.far;
      const computed = frustum.computeCullingVolume(
        camera.positionWC,
        camera.directionWC,
        camera.upWC,
      );
      for (let i = 0; i < 5; i++) volume.planes[i] = computed.planes[i];
      ready = true;
    },
    contains(position, radius = 1000) {
      if (!ready || !position) return true;
      if (portFrame) {
        const eye = portFrame.position;
        const dx = position.x - eye.x;
        const dy = position.y - eye.y;
        const dz = position.z - eye.z;
        const forward =
          dx * portFrame.direction.x +
          dy * portFrame.direction.y +
          dz * portFrame.direction.z;
        if (forward + radius <= 0) return false;
        const lateral =
          dx * portFrame.right.x +
          dy * portFrame.right.y +
          dz * portFrame.right.z;
        const vertical =
          dx * portFrame.up.x + dy * portFrame.up.y + dz * portFrame.up.z;
        const tanY = Math.tan(portFrame.fovy / 2) * (1 + 2 * padding);
        const tanX = tanY * portFrame.aspectRatio;
        const z = Math.max(1, forward);
        if (Math.abs(lateral) - radius > z * tanX) return false;
        if (Math.abs(vertical) - radius > z * tanY) return false;
        return true;
      }
      sphere.center = position;
      sphere.radius = radius;
      return volume.computeVisibility(sphere) !== Cesium.Intersect.OUTSIDE;
    },
  };
}
