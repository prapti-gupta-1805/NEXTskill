import React, { useEffect, useRef, useState } from "react";
import { getAuth, updateProfile, updatePassword } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject,
} from "firebase/storage";
import { app, db } from "../firebase/firebase";
import { useNavigate } from "react-router-dom";

const EditProfilePage: React.FC = () => {
  const auth = getAuth(app);
  const storage = getStorage(app);
  const user = auth.currentUser;
  const navigate = useNavigate();

  // Form state
  const [name, setName] = useState(user?.displayName || "");
  const [profilePhoto, setProfilePhoto] = useState<File | null>(null);
  const [photoURL, setPhotoURL] = useState<string>(user?.photoURL || "");
  const [previewURL, setPreviewURL] = useState<string | null>(null);
  const [linkedin, setLinkedin] = useState("");
  const [github, setGithub] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Load Firestore data on mount
  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const docRef = doc(db, "user", user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          setLinkedin(data.linkedin || "");
          setGithub(data.github || "");
          setPhotoURL(data.photoURL ?? user.photoURL ?? "");
        }
      } catch (err) {
        console.error("Error loading profile:", err);
      }
    })();
  }, [user]);

  // Create & clean up preview URL
  useEffect(() => {
    if (!profilePhoto) {
      setPreviewURL(null);
      return;
    }
    const url = URL.createObjectURL(profilePhoto);
    setPreviewURL(url);
    return () => {
      URL.revokeObjectURL(url);
      setPreviewURL(null);
    };
  }, [profilePhoto]);

  const storagePath = (uid: string) => `profilePhotos/${uid}/profile.jpg`;

  const handleSave = async () => {
    if (!user) return;
    setLoading(true);
    try {
      let newPhotoURL = photoURL || null;

      if (profilePhoto) {
        const storageRef = ref(storage, storagePath(user.uid));
        await uploadBytes(storageRef, profilePhoto);
        newPhotoURL = await getDownloadURL(storageRef);
      }

      await updateProfile(user, {
        displayName: name,
        photoURL: newPhotoURL || null,
      });

      await setDoc(
        doc(db, "user", user.uid),
        { linkedin: linkedin || null, github: github || null, photoURL: newPhotoURL || null },
        { merge: true }
      );

      if (newPassword) {
        try {
          await updatePassword(user, newPassword);
        } catch (pwErr) {
          console.error("Password update failed:", pwErr);
        }
      }

      setPhotoURL(newPhotoURL || "");
      setProfilePhoto(null);
      if (fileInputRef.current) fileInputRef.current.value = "";

      navigate("/home");
    } catch (err) {
      console.error("Save failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const storageRef = ref(storage, storagePath(user.uid));
      try {
        await deleteObject(storageRef);
      } catch {
        // ignore delete errors
      }
      await updateProfile(user, { photoURL: null });
      await setDoc(doc(db, "user", user.uid), { photoURL: null }, { merge: true });

      setPhotoURL("");
      setProfilePhoto(null);
      setPreviewURL(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      console.error("Remove photo failed:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white flex justify-center px-6 py-10">
      <div className="w-full max-w-2xl bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl shadow-lg overflow-hidden mt-10">
        {/* Header */}
        <div className="px-8 py-6 border-b border-white/10 flex items-center justify-between">
          <h1 className="text-2xl font-bold">Edit Profile</h1>
          <div className="flex gap-3">
            <button
              onClick={() => navigate("/home")}
              className="px-6 py-2 bg-gray-600 rounded-lg font-semibold hover:bg-gray-700 transition"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={loading}
              className="px-6 py-2 bg-blue-600 rounded-lg font-semibold hover:bg-blue-700 transition disabled:opacity-50"
            >
              {loading ? "Saving..." : "Save"}
            </button>
          </div>
        </div>

        {/* Form */}
        <div className="p-8 space-y-6">
          {/* Full Name */}
          <div>
            <label className="block text-sm font-medium mb-2">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2 rounded-lg bg-black/40 border border-white/20 focus:border-blue-500 focus:ring focus:ring-blue-500/40"
            />
          </div>

          {/* Change Password */}
          <div>
            <label className="block text-sm font-medium mb-2">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Leave empty to keep current"
              className="w-full px-4 py-2 rounded-lg bg-black/40 border border-white/20 focus:border-blue-500 focus:ring focus:ring-blue-500/40"
            />
          </div>

          {/* Profile Photo */}
          <div>
            <label className="block text-sm font-medium mb-2">Profile Photo</label>
            <div className="flex items-center gap-4">
              <div className="w-24 h-24 rounded-full bg-white/10 overflow-hidden border border-white/20 flex-shrink-0">
                {previewURL ? (
                  <img src={previewURL} alt="Preview" className="w-full h-full object-cover" />
                ) : photoURL ? (
                  <img src={photoURL} alt="Current" className="w-full h-full object-cover" />
                ) : (
                  <img src="/default-avatar.png" alt="Default" className="w-full h-full object-cover" />
                )}
              </div>

              <div className="flex flex-col gap-2">
                <label
                  htmlFor="file-upload"
                  className="inline-flex items-center gap-3 px-4 py-2 bg-blue-600 rounded-lg cursor-pointer hover:bg-blue-700 transition"
                >
                  <span className="text-sm font-medium">Upload Photo</span>
                  <input
                    id="file-upload"
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => setProfilePhoto(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>

                {profilePhoto ? (
                  <span className="text-xs text-gray-300">{profilePhoto.name}</span>
                ) : photoURL ? (
                  <span className="text-xs text-gray-300">Current photo in use</span>
                ) : (
                  <span className="text-xs text-gray-300">No photo set</span>
                )}

                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="px-4 py-2 bg-gray-600 rounded-lg font-medium hover:bg-gray-700 transition disabled:opacity-50"
                >
                  Remove Photo
                </button>
              </div>
            </div>
          </div>

          {/* LinkedIn */}
          <div>
            <label className="block text-sm font-medium mb-2">LinkedIn</label>
            <input
              type="text"
              value={linkedin}
              onChange={(e) => setLinkedin(e.target.value)}
              placeholder="LinkedIn URL"
              className="w-full px-4 py-2 rounded-lg bg-black/40 border border-white/20 focus:border-blue-500 focus:ring focus:ring-blue-500/40"
            />
          </div>

          {/* GitHub */}
          <div>
            <label className="block text-sm font-medium mb-2">GitHub</label>
            <input
              type="text"
              value={github}
              onChange={(e) => setGithub(e.target.value)}
              placeholder="GitHub URL"
              className="w-full px-4 py-2 rounded-lg bg-black/40 border border-white/20 focus:border-blue-500 focus:ring focus:ring-blue-500/40"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default EditProfilePage;
