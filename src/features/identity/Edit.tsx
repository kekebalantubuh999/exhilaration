import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { db } from "../../lib/auth";
import { Field, useData } from "../../app/ui";
export function EditProfile() {
  const { profile } = useData(),
    [msg, show] = useState(""),
    client = useQueryClient();
  return (
    <details>
      <summary>Ubah profil kelas</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const { error } = await db!
            .from("class_profile")
            .update(Object.fromEntries(new FormData(e.currentTarget)))
            .eq("class_name", profile.class_name);
          show(error?.message || "Profil tersimpan.");
          await client.invalidateQueries({ queryKey: ["state"] });
        }}
      >
        <Field label="Jargon" name="jargon" value={profile.jargon} optional />
        <Field label="Visi" name="vision" value={profile.vision} optional />
        <Field label="Misi" name="mission" value={profile.mission} optional />
        <label>
          Sejarah kelas
          <textarea defaultValue={profile.about} name="about" />
        </label>
        <button className="btn">Simpan</button>
        <small role="status">{msg}</small>
      </form>
    </details>
  );
}
export function EditPhoto({
  slug,
  staff = false,
}: {
  slug: string;
  staff?: boolean;
}) {
  const [msg, show] = useState(""),
    { me } = useData(),
    client = useQueryClient();
  return (
    <details>
      <summary>Ubah foto</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const file = new FormData(e.currentTarget).get("photo");
          if (!(file instanceof File)) return;
          try {
            if (file.size > 1048576) throw Error("Ukuran maksimal 1 MB.");
            const img = await createImageBitmap(file);
            if (img.width !== img.height || img.width < 400)
              throw Error("Gunakan foto persegi minimal 400 × 400 piksel.");
            img.close();
            const path =
              me?.id +
              "/" +
              crypto.randomUUID() +
              (file.type === "image/webp" ? ".webp" : ".jpg");
            const bucket = db!.storage.from("avatars");
            const upload = await bucket.upload(path, file);
            if (upload.error) throw upload.error;
            const { error } = await db!
              .from(staff ? "organizations" : "students")
              .update({ photo_url: bucket.getPublicUrl(path).data.publicUrl })
              .eq("slug", slug);
            if (error) throw error;
            await client.invalidateQueries({ queryKey: ["state"] });
            show("Foto tersimpan.");
          } catch (err) {
            show((err as Error).message);
          }
        }}
      >
        <label>
          Foto publik JPG atau WebP
          <input
            type="file"
            required
            name="photo"
            accept="image/jpeg,image/webp"
          />
        </label>
        <button className="btn">Unggah</button>
        <small role="status">{msg}</small>
      </form>
    </details>
  );
}
