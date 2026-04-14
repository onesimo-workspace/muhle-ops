import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import {
  Camera,
  MapPin,
  AlertTriangle,
  Plus,
  Eye,
  Loader2,
  Edit2,
  Trash2,
  Navigation,
  Gauge,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

/**
 * UC02: Site Survey Portal
 * Allows field engineers to conduct on-site surveys with geolocation and risk assessment
 * Route: /surveys
 */

interface SiteSurvey {
  id: string;
  project_id: string;
  created_by: string;
  title: string;
  description: string | null;
  survey_date: string;
  site_address: string;
  site_latitude: number | null;
  site_longitude: number | null;
  site_conditions: string | null;
  access_points: string | null;
  soil_type: string | null;
  ground_elevation: number | null;
  water_source_nearby: boolean;
  utilities_on_site: boolean;
  utilities_details: string | null;
  safety_hazards: string | null;
  environmental_concerns: string | null;
  status: "draft" | "submitted" | "approved";
  approved_by: string | null;
  approved_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  project_name?: string;
  photo_count?: number;
  observation_count?: number;
  risk_count?: number;
}

interface Project {
  id: string;
  title: string;
}

export default function SiteSurveys() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();

  const [surveys, setSurveys] = useState<SiteSurvey[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [selectedSurvey, setSelectedSurvey] = useState<SiteSurvey | null>(null);
  const [gpsPermission, setGpsPermission] = useState<boolean | null>(null);
  const [currentLocation, setCurrentLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  const [newSurvey, setNewSurvey] = useState({
    project_id: "",
    title: "",
    description: "",
    survey_date: new Date().toISOString().split("T")[0],
    site_address: "",
    site_latitude: null as number | null,
    site_longitude: null as number | null,
    site_conditions: "",
    access_points: "",
    soil_type: "",
    ground_elevation: null as number | null,
    water_source_nearby: false,
    utilities_on_site: false,
    utilities_details: "",
    safety_hazards: "",
    environmental_concerns: "",
  });

  useEffect(() => {
    loadData();
    requestGPSPermission();
  }, []);

  const requestGPSPermission = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setCurrentLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
          setGpsPermission(true);
        },
        (error) => {
          console.log("GPS permission denied:", error);
          setGpsPermission(false);
        }
      );
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      // Load projects for dropdown
      const { data: projectsData, error: projectsError } = await supabase
        .from("projects")
        .select("id, title");

      if (projectsError) throw projectsError;
      setProjects(projectsData || []);

      // Load user's surveys
      const { data: surveysData, error: surveysError } = await supabase
        .from("v_site_survey_summary")
        .select("*")
        .order("survey_date", { ascending: false });

      if (surveysError) throw surveysError;
      setSurveys(surveysData || []);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to load surveys";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSurvey = async () => {
    if (!newSurvey.project_id || !newSurvey.title || !newSurvey.survey_date) {
      toast({
        title: "Validation Error",
        description: "Please fill in required fields (project, title, date)",
        variant: "destructive",
      });
      return;
    }

    try {
      const { error } = await supabase.from("site_surveys").insert([
        {
          project_id: newSurvey.project_id,
          created_by: user?.id,
          title: newSurvey.title,
          description: newSurvey.description || null,
          survey_date: newSurvey.survey_date,
          site_address: newSurvey.site_address,
          site_latitude: newSurvey.site_latitude,
          site_longitude: newSurvey.site_longitude,
          site_conditions: newSurvey.site_conditions || null,
          access_points: newSurvey.access_points || null,
          soil_type: newSurvey.soil_type || null,
          ground_elevation: newSurvey.ground_elevation,
          water_source_nearby: newSurvey.water_source_nearby,
          utilities_on_site: newSurvey.utilities_on_site,
          utilities_details: newSurvey.utilities_details || null,
          safety_hazards: newSurvey.safety_hazards || null,
          environmental_concerns: newSurvey.environmental_concerns || null,
          status: "draft",
        },
      ]);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Survey created successfully",
      });

      setCreateDialogOpen(false);
      setNewSurvey({
        project_id: "",
        title: "",
        description: "",
        survey_date: new Date().toISOString().split("T")[0],
        site_address: "",
        site_latitude: null,
        site_longitude: null,
        site_conditions: "",
        access_points: "",
        soil_type: "",
        ground_elevation: null,
        water_source_nearby: false,
        utilities_on_site: false,
        utilities_details: "",
        safety_hazards: "",
        environmental_concerns: "",
      });

      loadData();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to create survey";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const handleUseCurrentLocation = () => {
    if (currentLocation) {
      setNewSurvey({
        ...newSurvey,
        site_latitude: currentLocation.lat,
        site_longitude: currentLocation.lng,
      });
      toast({
        title: "Location captured",
        description: `Coordinates: ${currentLocation.lat.toFixed(4)}, ${currentLocation.lng.toFixed(4)}`,
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "draft":
        return "bg-gray-100 text-gray-800";
      case "submitted":
        return "bg-yellow-100 text-yellow-800";
      case "approved":
        return "bg-green-100 text-green-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  if (!user) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Site Surveys"
          description="Sign in to create and manage site surveys"
        />
        <Alert>
          <AlertDescription>
            Please sign in to access surveys.{" "}
            <Button variant="link" onClick={() => navigate("/auth")}>
              Go to login
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Site Surveys"
          description="Document site conditions with photos and risk assessments"
        />
        <Button onClick={() => setCreateDialogOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          New Survey
        </Button>
      </div>

      {/* GPS Status */}
      {gpsPermission === false && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            GPS access is disabled. Enable location services to capture photo coordinates.
          </AlertDescription>
        </Alert>
      )}

      {/* Surveys Grid */}
      {loading ? (
        <Card>
          <CardContent className="pt-6 flex items-center justify-center h-40">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </CardContent>
        </Card>
      ) : surveys.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center text-muted-foreground py-12">
            <p>No surveys yet. Create your first survey to get started.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {surveys.map((survey) => (
            <Card key={survey.id} className="hover:shadow-md transition-shadow">
              <CardContent className="pt-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-lg">{survey.title}</h3>
                      <Badge className={getStatusColor(survey.status)}>
                        {survey.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{survey.project_name}</p>
                    <div className="grid grid-cols-2 gap-4 text-sm mt-3">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-red-500" />
                        <span>{survey.site_address}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Camera className="h-4 w-4 text-blue-500" />
                        <span>{survey.photo_count || 0} photos</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-orange-500" />
                        <span>{survey.risk_count || 0} risks</span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {new Date(survey.survey_date).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  <Button
                    onClick={() => {
                      setSelectedSurvey(survey);
                      setViewDialogOpen(true);
                    }}
                    variant="outline"
                    size="sm"
                    className="gap-2"
                  >
                    <Eye className="h-4 w-4" />
                    View Details
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Survey Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-lg max-h-96 overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create New Site Survey</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Project Selection */}
            <div className="space-y-2">
              <Label htmlFor="project" className="required">
                Project <span className="text-red-500">*</span>
              </Label>
              <Select value={newSurvey.project_id} onValueChange={(value) =>
                setNewSurvey({ ...newSurvey, project_id: value })
              }>
                <SelectTrigger>
                  <SelectValue placeholder="Select project" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Survey Title */}
            <div className="space-y-2">
              <Label htmlFor="title" className="required">
                Survey Title <span className="text-red-500">*</span>
              </Label>
              <Input
                id="title"
                placeholder="e.g., Foundation Assessment"
                value={newSurvey.title}
                onChange={(e) =>
                  setNewSurvey({ ...newSurvey, title: e.target.value })
                }
              />
            </div>

            {/* Survey Date */}
            <div className="space-y-2">
              <Label htmlFor="date" className="required">
                Survey Date <span className="text-red-500">*</span>
              </Label>
              <Input
                id="date"
                type="date"
                value={newSurvey.survey_date}
                onChange={(e) =>
                  setNewSurvey({ ...newSurvey, survey_date: e.target.value })
                }
              />
            </div>

            {/* Site Address */}
            <div className="space-y-2">
              <Label htmlFor="address">Site Address</Label>
              <Input
                id="address"
                placeholder="Street address or site location"
                value={newSurvey.site_address}
                onChange={(e) =>
                  setNewSurvey({ ...newSurvey, site_address: e.target.value })
                }
              />
            </div>

            {/* GPS Location */}
            <div className="space-y-2">
              <Label>GPS Coordinates</Label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  placeholder="Latitude"
                  value={newSurvey.site_latitude || ""}
                  onChange={(e) =>
                    setNewSurvey({
                      ...newSurvey,
                      site_latitude: e.target.value ? parseFloat(e.target.value) : null,
                    })
                  }
                  step="0.0001"
                  className="flex-1"
                />
                <Input
                  type="number"
                  placeholder="Longitude"
                  value={newSurvey.site_longitude || ""}
                  onChange={(e) =>
                    setNewSurvey({
                      ...newSurvey,
                      site_longitude: e.target.value ? parseFloat(e.target.value) : null,
                    })
                  }
                  step="0.0001"
                  className="flex-1"
                />
              </div>
              {gpsPermission && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleUseCurrentLocation}
                  className="gap-2 w-full"
                >
                  <Navigation className="h-4 w-4" />
                  Use Current Location
                </Button>
              )}
              {currentLocation && (
                <p className="text-xs text-muted-foreground">
                  Current: {currentLocation.lat.toFixed(4)}, {currentLocation.lng.toFixed(4)}
                </p>
              )}
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Survey overview and notes"
                value={newSurvey.description}
                onChange={(e) =>
                  setNewSurvey({ ...newSurvey, description: e.target.value })
                }
                className="min-h-20"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" onClick={handleCreateSurvey} className="gap-2">
              <Plus className="h-4 w-4" />
              Create Survey
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Survey Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-lg max-h-96 overflow-y-auto">
          {selectedSurvey && (
            <>
              <DialogHeader>
                <DialogTitle>{selectedSurvey.title}</DialogTitle>
              </DialogHeader>

              <div className="space-y-4">
                <div className="space-y-2 pb-4 border-b">
                  <div>
                    <span className="font-semibold">Project:</span>
                    <p className="text-sm">{selectedSurvey.project_name}</p>
                  </div>
                  <div>
                    <span className="font-semibold">Date:</span>
                    <p className="text-sm">
                      {new Date(selectedSurvey.survey_date).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    <span>{selectedSurvey.site_address}</span>
                  </div>
                </div>

                {selectedSurvey.site_latitude && selectedSurvey.site_longitude && (
                  <div className="space-y-2 pb-4 border-b">
                    <span className="font-semibold text-sm">GPS Location:</span>
                    <p className="text-xs text-muted-foreground">
                      {selectedSurvey.site_latitude.toFixed(6)}, {selectedSurvey.site_longitude.toFixed(6)}
                    </p>
                  </div>
                )}

                {selectedSurvey.description && (
                  <div className="space-y-2 pb-4 border-b">
                    <span className="font-semibold text-sm">Description:</span>
                    <p className="text-sm">{selectedSurvey.description}</p>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 py-3 bg-muted/50 rounded px-3">
                  <div className="text-center">
                    <p className="text-2xl font-bold">{selectedSurvey.photo_count || 0}</p>
                    <p className="text-xs text-muted-foreground">Photos</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold">{selectedSurvey.risk_count || 0}</p>
                    <p className="text-xs text-muted-foreground">Risks</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold">{selectedSurvey.observation_count || 0}</p>
                    <p className="text-xs text-muted-foreground">Observations</p>
                  </div>
                </div>

                <Button className="w-full gap-2">
                  <Edit2 className="h-4 w-4" />
                  Edit Survey
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
